import { useRef, useState, useCallback, useEffect } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { Mic, PhoneOff, Activity, Eye, EyeOff } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { getVoiceScript } from '../config/voiceScripts';
import { createInquiry } from '../services/inquiryService';
import { base64ToUint8Array, createPcmBlob, decodeAudioData } from '../utils/audioUtils';
import { generateId } from '../utils/helpers';

/**
 * Voice Agent - Data Collection Only (No Scheduling)
 * Collects patient information for callback
 *
 * @param {Object} props
 * @param {string} props.locationId - Location UUID
 * @param {string} props.clinicName - Clinic/org name
 * @param {string} props.locationName - Location name
 * @param {boolean} props.testMode - Mark collected data as test data
 * @param {Function} props.onInquiryCollected - Optional callback when inquiry is saved
 */
export default function VoiceAgentLite({ locationId, clinicName = 'Clinic', locationName = '', testMode = false, onInquiryCollected }) {
    const { theme } = useTheme();
    const { user } = useAuth();

    // Load location-specific voice script
    const voiceScript = getVoiceScript(locationId, clinicName, locationName);
    const displayName = voiceScript.displayName;

    // Core state
    const [isActive, setIsActive] = useState(false);
    const [status, setStatus] = useState('idle');
    const [volume, setVolume] = useState(0);

    // Transcript state
    const [transcript, setTranscript] = useState([]);
    const [showTranscript, setShowTranscript] = useState(true);

    // Call metadata
    const [callStartTime, setCallStartTime] = useState(null);
    const [callDuration, setCallDuration] = useState(0);

    // Refs
    const sessionRef = useRef(null);
    const pcAudioSenderRef = useRef(null);
    const audioContextRef = useRef(null);
    const analyzerRef = useRef(null);
    const callTimerRef = useRef(null);

    const filterInternalReasoning = (text) => {
        if (!text) return null;
        const reasoningPatterns = [
            /^(Okay, so|Let me think|I need to|First,|Next,|Now,)/i,
            /\*\*.*?\*\*/g,
            /^#+ /gm,
        ];
        let cleaned = text;
        reasoningPatterns.forEach(pattern => {
            cleaned = cleaned.replace(pattern, '');
        });
        cleaned = cleaned.trim();
        if (!cleaned || cleaned.length < 3) return null;
        return cleaned;
    };

    const addToTranscript = useCallback((role, text) => {
        const filteredText = role === 'maya' ? filterInternalReasoning(text) : text;
        if (filteredText === null) return;
        setTranscript(prev => [...prev, {
            id: generateId(),
            role,
            text: filteredText,
            timestamp: new Date().toLocaleTimeString()
        }]);
    }, []);

    const ensureAudioContext = () => {
        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({
                sampleRate: 24000,
            });
        } else if (audioContextRef.current.state === 'suspended') {
            audioContextRef.current.resume();
        }
        return audioContextRef.current;
    };

    const handleToolCall = async (call, sessionPromise) => {
        console.log('Tool called:', call.name, call.args);
        addToTranscript('system', 'Saving patient information...');

        if (call.name === 'savePatientInquiry') {
            const args = call.args;
            try {
                const inquiryData = {
                    firstName: args.firstName,
                    lastName: args.lastName,
                    email: args.email,
                    phoneNumber: args.phoneNumber,
                    insuranceProvider: args.insuranceProvider || 'Not provided',
                    reasonForVisit: args.reasonForVisit,
                    callSource: testMode ? 'portal_voice_test' : 'portal_voice',
                    callDuration: Math.floor((new Date() - callStartTime) / 1000),
                    transcript: transcript,
                };

                const inquiryId = await createInquiry(inquiryData, locationId, user?.orgId);
                console.log('Inquiry saved with ID:', inquiryId);
                addToTranscript('system', 'Information saved successfully');

                if (onInquiryCollected) {
                    onInquiryCollected({ id: inquiryId, ...inquiryData });
                }

                const session = await sessionPromise;
                session.sendToolResponse({
                    functionResponses: {
                        id: call.id,
                        name: call.name,
                        response: { success: true, message: 'Patient information saved successfully' }
                    }
                });
            } catch (error) {
                console.error('Error saving inquiry:', error);
                addToTranscript('system', 'Error saving information');
                const session = await sessionPromise;
                session.sendToolResponse({
                    functionResponses: {
                        id: call.id,
                        name: call.name,
                        response: { success: false, error: error.message }
                    }
                });
            }
        }
    };

    const playAudioChunk = async (audioChunk) => {
        if (!audioChunk || audioChunk.length === 0) return;
        const audioContext = ensureAudioContext();
        if (!audioContext) return;
        try {
            const uint8Array = base64ToUint8Array(audioChunk);
            const audioBuffer = await decodeAudioData(audioContext, uint8Array);
            const source = audioContext.createBufferSource();
            source.buffer = audioBuffer;
            if (!analyzerRef.current) {
                analyzerRef.current = audioContext.createAnalyser();
                analyzerRef.current.fftSize = 256;
            }
            source.connect(analyzerRef.current);
            analyzerRef.current.connect(audioContext.destination);
            source.start();
            const updateVolume = () => {
                if (!analyzerRef.current) return;
                const dataArray = new Uint8Array(analyzerRef.current.frequencyBinCount);
                analyzerRef.current.getByteFrequencyData(dataArray);
                const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
                setVolume(Math.min(average / 128, 1));
                if (isActive) requestAnimationFrame(updateVolume);
            };
            updateVolume();
        } catch (error) {
            console.error('Error playing audio:', error);
        }
    };

    const startSession = async () => {
        try {
            setStatus('connecting');
            setCallStartTime(new Date());
            addToTranscript('system', `Starting session for ${displayName}...`);

            const client = new GoogleGenAI({
                apiKey: import.meta.env.VITE_GEMINI_API_KEY
            });

            const session = await client.models.generateContentStream({
                model: voiceScript.model,
                systemInstruction: voiceScript.systemInstruction,
                tools: voiceScript.tools,
                generationConfig: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: {
                        voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceScript.voiceName } }
                    }
                }
            });

            sessionRef.current = session;
            ensureAudioContext();
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });

            mediaRecorder.ondataavailable = async (event) => {
                if (event.data.size > 0 && sessionRef.current) {
                    const pcmBlob = await createPcmBlob(event.data);
                    sessionRef.current.send({
                        realtimeInput: {
                            mediaChunks: [{ mimeType: 'audio/pcm', data: await pcmBlob.arrayBuffer() }]
                        }
                    });
                }
            };

            mediaRecorder.start(100);
            pcAudioSenderRef.current = mediaRecorder;
            setStatus('connected');
            setIsActive(true);
            addToTranscript('system', 'Connected - Start speaking!');

            callTimerRef.current = setInterval(() => {
                setCallDuration(prev => prev + 1);
            }, 1000);

            for await (const response of session.stream) {
                if (response.toolCalls) {
                    for (const call of response.toolCalls) {
                        await handleToolCall(call, Promise.resolve(session));
                    }
                }
                if (response.candidates?.[0]?.content?.parts) {
                    for (const part of response.candidates[0].content.parts) {
                        if (part.inlineData?.data) await playAudioChunk(part.inlineData.data);
                        if (part.text) addToTranscript('maya', part.text);
                    }
                }
                if (response.serverContent?.turnComplete && response.serverContent?.modelTurn?.parts) {
                    for (const part of response.serverContent.modelTurn.parts) {
                        if (part.text) addToTranscript('user', part.text);
                    }
                }
            }
        } catch (error) {
            console.error('Session error:', error);
            setStatus('error');
            addToTranscript('system', `Error: ${error.message}`);
            stopSession();
        }
    };

    const stopSession = () => {
        if (pcAudioSenderRef.current) {
            try {
                pcAudioSenderRef.current.stop();
            } catch (e) { /* already stopped */ }
            pcAudioSenderRef.current.stream?.getTracks().forEach(track => track.stop());
            pcAudioSenderRef.current = null;
        }
        if (sessionRef.current) {
            sessionRef.current.close?.();
            sessionRef.current = null;
        }
        if (callTimerRef.current) {
            clearInterval(callTimerRef.current);
            callTimerRef.current = null;
        }
        setIsActive(false);
        setStatus('idle');
        setVolume(0);
        addToTranscript('system', `Session ended. Duration: ${callDuration}s`);
    };

    useEffect(() => {
        return () => {
            stopSession();
            if (audioContextRef.current) {
                audioContextRef.current.close().catch(() => {});
                audioContextRef.current = null;
            }
            analyzerRef.current = null;
        };
    }, []);

    const formatDuration = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div className="max-w-2xl mx-auto p-6">
            <div className="text-center mb-8">
                <h2 className="text-3xl font-bold mb-2" style={{ color: theme.textPrimary }}>
                    {displayName} - Voice Agent
                </h2>
                <p style={{ color: theme.textMuted }}>
                    Data Collection Assistant {testMode && '(Test Mode)'}
                </p>
            </div>

            <div
                className="p-8 rounded-2xl mb-6 transition-all duration-300"
                style={{
                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                    border: `2px solid ${isActive ? theme.accentPrimary : theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                    boxShadow: isActive ? `0 0 30px ${theme.accentPrimary}40` : 'none'
                }}
            >
                <div className="flex justify-between items-center mb-6">
                    <div className="flex items-center gap-2">
                        <Activity size={20} style={{ color: theme.accentPrimary }} />
                        <span style={{ color: theme.textPrimary }} className="font-medium">
                            {status === 'idle' && 'Ready'}
                            {status === 'connecting' && 'Connecting...'}
                            {status === 'connected' && 'Active'}
                            {status === 'error' && 'Error'}
                        </span>
                    </div>
                    {isActive && (
                        <div style={{ color: theme.textMuted }}>
                            {formatDuration(callDuration)}
                        </div>
                    )}
                </div>

                <div className="flex justify-center mb-6">
                    <div
                        className="relative w-32 h-32 rounded-full flex items-center justify-center transition-all duration-300"
                        style={{
                            background: isActive ? `${theme.accentPrimary}20` : `${theme.textMuted}10`,
                            transform: `scale(${1 + volume * 0.2})`
                        }}
                    >
                        <Mic size={48} style={{ color: isActive ? theme.accentPrimary : theme.textMuted }} />
                    </div>
                </div>

                <div className="text-center">
                    {!isActive ? (
                        <button
                            onClick={startSession}
                            disabled={status === 'connecting'}
                            className="px-8 py-4 rounded-xl font-medium transition-all duration-300 hover:shadow-lg disabled:opacity-50"
                            style={{ background: theme.accentPrimary, color: 'white' }}
                        >
                            {status === 'connecting' ? 'Connecting...' : 'Start Call'}
                        </button>
                    ) : (
                        <button
                            onClick={stopSession}
                            className="px-8 py-4 rounded-xl font-medium transition-all duration-300 hover:shadow-lg"
                            style={{ background: '#ef4444', color: 'white' }}
                        >
                            <PhoneOff className="inline mr-2" size={20} />
                            End Call
                        </button>
                    )}
                </div>
            </div>

            <div
                className="rounded-2xl overflow-hidden"
                style={{
                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                }}
            >
                <div
                    className="p-4 flex justify-between items-center border-b"
                    style={{ borderColor: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }}
                >
                    <h3 className="font-medium" style={{ color: theme.textPrimary }}>Call Transcript</h3>
                    <button
                        onClick={() => setShowTranscript(!showTranscript)}
                        className="p-2 rounded-lg hover:bg-opacity-10"
                        style={{ color: theme.textMuted }}
                    >
                        {showTranscript ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                </div>

                {showTranscript && (
                    <div className="p-4 max-h-96 overflow-y-auto space-y-3">
                        {transcript.length === 0 ? (
                            <p className="text-center" style={{ color: theme.textMuted }}>
                                Start a call to see the transcript...
                            </p>
                        ) : (
                            transcript.map(entry => (
                                <div key={entry.id} className="flex gap-3">
                                    <div
                                        className="px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap"
                                        style={{
                                            background: entry.role === 'maya' ? `${theme.accentPrimary}20` :
                                                       entry.role === 'system' ? `${theme.textMuted}20` : '#3b82f620',
                                            color: entry.role === 'maya' ? theme.accentPrimary :
                                                  entry.role === 'system' ? theme.textMuted : '#3b82f6'
                                        }}
                                    >
                                        {entry.role.toUpperCase()}
                                    </div>
                                    <div className="flex-1">
                                        <p style={{ color: theme.textPrimary }}>{entry.text}</p>
                                        <p className="text-xs mt-1" style={{ color: theme.textMuted }}>
                                            {entry.timestamp}
                                        </p>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
