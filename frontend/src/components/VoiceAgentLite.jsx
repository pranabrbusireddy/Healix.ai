import { useRef, useState, useCallback, useEffect } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { Mic, PhoneOff, Activity, Zap, Eye, EyeOff, Clock, MapPin } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { base64ToUint8Array, createPcmBlob, decodeAudioData } from '../utils/audioUtils';
import { generateId } from '../utils/helpers';
import { formatAvailabilityForAI, checkTimeAvailability, LOCATIONS } from '../data/availability';
import { formatInsuranceListForAI } from '../data/insuranceProviders';

// Optimized scheduling-focused system prompt
const SYSTEM_INSTRUCTION = `You are MAYA, a voice-based dental scheduling assistant. You speak directly to patients on the phone.

## ABSOLUTE RULES - VIOLATION = FAILURE:
1. ONLY output the exact words you would SAY OUT LOUD to the patient.
2. NO internal monologue. NO reasoning. NO planning. NO commentary.
3. NO headers, titles, or labels.
4. Keep responses concise (under 30 words).

## CRITICAL DATA COLLECTION RULES:
*** YOU MUST VERIFY SPELLING FOR NAMES ***
- When you get the First Name, you MUST ask: "Could you please spell that for me?"
- When you get the Last Name, you MUST ask: "And can you spell your last name as well?"
- DO NOT proceed until you have confirmed the spelling of both names.

SCHEDULING FLOW:
1. Greet and ask which office (Belle Mead or Reddington)
2. Get date and time preference
3. Use checkAvailability tool silently
4. If available:
   a. Ask for First Name (AND ASK FOR SPELLING)
   b. Ask for Last Name (AND ASK FOR SPELLING)
   c. Phone number
   d. Email
   e. Insurance
   f. Reason for visit
5. Use saveAppointment tool silently
6. Confirm booking

AVAILABILITY DATA:
${formatAvailabilityForAI()}

${formatInsuranceListForAI()}
`;

// Tool definitions
const checkAvailabilityTool = {
    name: 'checkAvailability',
    description: 'Check if a specific time slot is available at a location. Returns availability status and alternatives if not available.',
    parameters: {
        type: 'OBJECT',
        properties: {
            location: { type: 'STRING', description: 'Belle Mead Dental or Reddington Dental' },
            date: { type: 'STRING', description: 'Date in YYYY-MM-DD format, or "today" for current date' },
            time: { type: 'STRING', description: 'Requested time like "4:00 PM" or "10:30 AM"' }
        },
        required: ['location', 'time']
    }
};

const saveAppointmentTool = {
    name: 'saveAppointment',
    description: 'Save confirmed appointment after all details collected.',
    parameters: {
        type: 'OBJECT',
        properties: {
            location: { type: 'STRING', description: 'Dental office location' },
            appointmentDate: { type: 'STRING', description: 'Appointment date' },
            appointmentTime: { type: 'STRING', description: 'Confirmed appointment time' },
            firstName: { type: 'STRING', description: 'Patient first name' },
            lastName: { type: 'STRING', description: 'Patient last name' },
            email: { type: 'STRING', description: 'Patient email' },
            phoneNumber: { type: 'STRING', description: 'Patient phone' },
            insuranceProvider: { type: 'STRING', description: 'Insurance provider name' },
            reasonForVisit: { type: 'STRING', description: 'Reason for appointment' }
        },
        required: ['location', 'appointmentTime', 'firstName', 'lastName', 'phoneNumber']
    }
};

/**
 * Voice-based scheduling assistant using Gemini Live API
 * @param {Object} props
 * @param {(data: import('../types').PatientData) => void} props.onPatientDataCollected - Callback when patient data is collected
 */
export default function VoiceAgentLite({ onPatientDataCollected }) {
    const { theme } = useTheme();

    // Core state
    const [isActive, setIsActive] = useState(false);
    const [status, setStatus] = useState('idle'); // idle, connecting, connected, error
    const [volume, setVolume] = useState(0);

    // Transcript state
    const [transcript, setTranscript] = useState([]);
    const [showTranscript, setShowTranscript] = useState(true);

    // Testing mode
    const [testMode, setTestMode] = useState(false);

    // Refs
    const audioContextRef = useRef(null);
    const inputSourceRef = useRef(null);
    const scriptProcessorRef = useRef(null);
    const sessionRef = useRef(null);
    const nextStartTimeRef = useRef(0);
    const sourcesRef = useRef(new Set());
    const transcriptEndRef = useRef(null);

    // Auto-scroll transcript
    useEffect(() => {
        transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [transcript]);

    // Parse basic markdown (bold and italic) to React elements
    const parseMarkdown = (text) => {
        if (!text) return text;

        // Split text by markdown patterns and convert to React elements
        const parts = [];
        let remaining = text;
        let key = 0;

        // Regex to match **bold** or *italic* text
        const regex = /(\*\*(.+?)\*\*|\*(.+?)\*)/g;
        let lastIndex = 0;
        let match;

        while ((match = regex.exec(text)) !== null) {
            // Add text before the match
            if (match.index > lastIndex) {
                parts.push(text.slice(lastIndex, match.index));
            }

            // Check if it's bold (**text**) or italic (*text*)
            if (match[2]) {
                // Bold text
                parts.push(<strong key={key++}>{match[2]}</strong>);
            } else if (match[3]) {
                // Italic text
                parts.push(<em key={key++}>{match[3]}</em>);
            }

            lastIndex = regex.lastIndex;
        }

        // Add remaining text after last match
        if (lastIndex < text.length) {
            parts.push(text.slice(lastIndex));
        }

        return parts.length > 0 ? parts : text;
    };

    // Filter out internal AI reasoning/thinking from responses
    const filterInternalReasoning = (text) => {
        if (!text) return null;

        const trimmed = text.trim();

        // Keywords that indicate internal reasoning/meta-commentary (not speech)
        const metaKeywords = [
            'approach', 'focus', 'inquire', 'protocol', 'scheduling flow',
            'leverage', 'parameters', 'tool call', 'checkAvailability', 'saveAppointment',
            'zeroing in', 'next step', 'upcoming response', 'determined', 'gathered',
            'successfully', 'confirmed', 'processing', 'analyzing', 'interpreting',
            'clarifying', 'verifying', 'unavailability', 'hypothetical'
        ];

        // Check for meta keywords
        const lowerText = trimmed.toLowerCase();
        for (const keyword of metaKeywords) {
            if (lowerText.includes(keyword)) {
                console.log('[Filter] Blocked (meta keyword):', trimmed.substring(0, 60) + '...');
                return null;
            }
        }

        // Patterns that indicate internal reasoning starts
        const badStarts = [
            /^Now,?\s+(I'm|my|I|the)/i,
            /^(I'm|I am|I have|I've)\s+(ready|currently|now|working|trying|checking)/i,
            /^My\s+(current|focus|next|approach)/i,
            /^(Confirming|Recording|Verifying|Analyzing|Interpreting|Clarifying|Scheduling|Processing|Checking|Gathering|Completing)/i,
            /^(Given|Following|Since|Having|To use|The (parameters|details|tool))/i,
            /^(Additionally|Furthermore|Moreover),?\s+I/i,
        ];

        for (const pattern of badStarts) {
            if (pattern.test(trimmed)) {
                console.log('[Filter] Blocked (bad start):', trimmed.substring(0, 60) + '...');
                return null;
            }
        }

        // Remove markdown headers like **Title** at the start
        let cleaned = trimmed.replace(/^\*\*[^*]+\*\*\s*/g, '').trim();

        // If the remaining text still looks like reasoning, skip it
        if (cleaned.length < 10) {
            return null;
        }

        // Check if it starts with something that sounds like speech
        const goodStarts = [
            /^(Hi|Hello|Hey|Great|Perfect|Okay|Sure|Alright|Wonderful|Excellent)/i,
            /^(Let me|I'll|I can|Would you|Could you|Can you|What|Which|When|Where)/i,
            /^(That|Your|You're|We|So,)/i,
            /^(One moment|Just a sec|Checking|Got it)/i,
        ];

        const looksLikeSpeech = goodStarts.some(pattern => pattern.test(cleaned));

        // If it doesn't look like speech and is long (probably reasoning), skip
        if (!looksLikeSpeech && cleaned.length > 100) {
            console.log('[Filter] Blocked (long non-speech):', cleaned.substring(0, 60) + '...');
            return null;
        }

        return cleaned;
    };

    const addToTranscript = useCallback((role, text) => {
        // Filter Maya's messages to remove internal reasoning
        const filteredText = role === 'maya' ? filterInternalReasoning(text) : text;

        // Skip if filtered out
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

    // Handle tool calls
    const handleToolCall = async (call, sessionPromise) => {
        console.log('Tool called:', call.name, call.args);
        addToTranscript('system', `🔧 Tool: ${call.name}`);

        if (call.name === 'checkAvailability') {
            const { location, date, time } = call.args;
            const dateStr = date === 'today' || !date ? new Date().toISOString().split('T')[0] : date;

            // Should await here now that checkTimeAvailability handles async Firebase calls
            let result;
            try {
                result = await checkTimeAvailability(location, dateStr, time);
            } catch (err) {
                console.error("Error checking availability:", err);
                result = { available: false, reason: "System error checking availability" };
            }

            addToTranscript('system', result.available
                ? `✅ ${time} available at ${location}`
                : `❌ ${time} not available - checking alternatives...`
            );

            const session = await sessionPromise;
            session.sendToolResponse({
                functionResponses: {
                    id: call.id,
                    name: call.name,
                    response: { result }
                }
            });
        }

        if (call.name === 'saveAppointment') {
            const args = call.args;
            const newPatient = {
                id: generateId(),
                firstName: args.firstName,
                lastName: args.lastName,
                email: args.email || '',
                phoneNumber: args.phoneNumber,
                location: args.location,
                insuranceProvider: args.insuranceProvider || '',
                reasonForCall: args.reasonForVisit || '',
                appointmentTime: args.appointmentTime,
                appointmentDate: args.appointmentDate || new Date().toISOString().split('T')[0],
                timestamp: new Date().toISOString(),
                status: 'scheduled'
            };

            console.log('Saving appointment:', newPatient);
            addToTranscript('system', `📅 Appointment saved: ${args.firstName} ${args.lastName} @ ${args.appointmentTime}`);
            onPatientDataCollected(newPatient);

            const session = await sessionPromise;
            session.sendToolResponse({
                functionResponses: {
                    id: call.id,
                    name: call.name,
                    response: { result: { success: true, confirmationNumber: generateId().toUpperCase() } }
                }
            });
        }
    };

    const startSession = async () => {
        try {
            setStatus('connecting');
            setTranscript([]);
            addToTranscript('system', 'Connecting to Maya...');

            ensureAudioContext();

            const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
            if (!apiKey) {
                addToTranscript('system', '❌ API Key not found');
                setStatus('error');
                return;
            }

            const ai = new GoogleGenAI({ apiKey });
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-12-2025',
                config: {
                    responseModalities: [Modality.AUDIO],
                    systemInstruction: SYSTEM_INSTRUCTION,
                    tools: [{ functionDeclarations: [checkAvailabilityTool, saveAppointmentTool] }],
                    speechConfig: {
                        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
                    },
                },
                callbacks: {
                    onopen: async () => {
                        console.log('Session Opened');
                        setStatus('connected');
                        setIsActive(true);
                        addToTranscript('system', '✅ Connected');

                        const inputCtx = new AudioContext({ sampleRate: 16000 });
                        const source = inputCtx.createMediaStreamSource(stream);
                        const processor = inputCtx.createScriptProcessor(4096, 1, 1);

                        processor.onaudioprocess = (e) => {
                            const inputData = e.inputBuffer.getChannelData(0);
                            let sum = 0;
                            for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
                            const rms = Math.sqrt(sum / inputData.length);
                            setVolume(Math.min(rms * 5, 1));

                            const pcmBlob = createPcmBlob(inputData);
                            sessionPromise.then(session => {
                                session.sendRealtimeInput({ media: pcmBlob });
                            });
                        };

                        source.connect(processor);
                        processor.connect(inputCtx.destination);
                        inputSourceRef.current = source;
                        scriptProcessorRef.current = processor;
                    },

                    onmessage: async (msg) => {
                        const serverContent = msg.serverContent;

                        if (serverContent?.interrupted) {
                            sourcesRef.current.forEach(s => s.stop());
                            sourcesRef.current.clear();
                            nextStartTimeRef.current = 0;
                        }

                        // Handle text transcription if available
                        if (serverContent?.modelTurn?.parts) {
                            for (const part of serverContent.modelTurn.parts) {
                                if (part.text) {
                                    addToTranscript('maya', part.text);
                                }
                            }
                        }

                        // Handle tool calls
                        if (msg.toolCall) {
                            for (const call of msg.toolCall.functionCalls) {
                                await handleToolCall(call, sessionPromise);
                            }
                        }

                        // Handle audio output
                        if (serverContent?.modelTurn?.parts?.[0]?.inlineData?.data) {
                            const base64 = serverContent.modelTurn.parts[0].inlineData.data;
                            const audioCtx = ensureAudioContext();
                            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, audioCtx.currentTime);

                            const audioBuffer = await decodeAudioData(
                                base64ToUint8Array(base64),
                                audioCtx
                            );

                            const source = audioCtx.createBufferSource();
                            source.buffer = audioBuffer;

                            // Speed up playback in test mode
                            if (testMode) {
                                source.playbackRate.value = 1.5;
                            }

                            source.connect(audioCtx.destination);
                            source.onended = () => sourcesRef.current.delete(source);
                            source.start(nextStartTimeRef.current);
                            nextStartTimeRef.current += audioBuffer.duration / (testMode ? 1.5 : 1);
                            sourcesRef.current.add(source);
                        }
                    },

                    onclose: () => {
                        console.log('Session Closed');
                        addToTranscript('system', '📴 Session ended');
                        setStatus('idle');
                        setIsActive(false);
                    },

                    onerror: (err) => {
                        console.error('Session Error', err);
                        addToTranscript('system', `❌ Error: ${err.message || 'Connection failed'}`);
                        setStatus('error');
                        setIsActive(false);
                    }
                }
            });

            sessionRef.current = sessionPromise;
        } catch (e) {
            console.error(e);
            addToTranscript('system', `❌ ${e.message}`);
            setStatus('error');
        }
    };

    const endSession = async () => {
        if (sessionRef.current) {
            const session = await sessionRef.current;
            session.close();
        }
        if (scriptProcessorRef.current) scriptProcessorRef.current.disconnect();
        if (inputSourceRef.current) inputSourceRef.current.disconnect();
        if (audioContextRef.current) audioContextRef.current.close();
        audioContextRef.current = null;
        setIsActive(false);
        setStatus('idle');
        setVolume(0);
    };

    return (
        <div className="flex flex-col lg:flex-row gap-6 h-full p-4 max-w-7xl mx-auto animate-fade-in">
            {/* Left Panel - Voice Agent */}
            <div
                className="flex-1 flex flex-col items-center justify-center rounded-2xl border p-8 min-h-[400px] animate-slide-up"
                style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}
            >

                {/* Status Bar */}
                <div className="flex items-center gap-3 mb-8 w-full justify-center flex-wrap">
                    <button
                        onClick={() => setTestMode(!testMode)}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 border active:scale-95"
                        style={{
                            backgroundColor: testMode ? theme.warningBg : `${theme.textPrimary}05`,
                            color: testMode ? theme.warning : theme.textSecondary,
                            borderColor: testMode ? `${theme.warning}40` : theme.border
                        }}
                    >
                        <Zap className={`w-3 h-3 transition-transform duration-300 ${testMode ? 'rotate-12' : ''}`} />
                        {testMode ? '1.5x Speed' : 'Test Mode'}
                    </button>

                    <button
                        onClick={() => setShowTranscript(!showTranscript)}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 border active:scale-95"
                        style={{
                            backgroundColor: showTranscript ? `${theme.accentPrimary}10` : `${theme.textPrimary}05`,
                            color: showTranscript ? theme.accentPrimary : theme.textSecondary,
                            borderColor: showTranscript ? `${theme.accentPrimary}30` : theme.border
                        }}
                    >
                        {showTranscript ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        Transcript
                    </button>

                    <div
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all duration-300"
                        style={{
                            backgroundColor: status === 'connected' ? theme.successBg :
                                status === 'connecting' ? theme.warningBg :
                                    status === 'error' ? theme.errorBg : `${theme.textPrimary}05`,
                            color: status === 'connected' ? theme.success :
                                status === 'connecting' ? theme.warning :
                                    status === 'error' ? theme.error : theme.textMuted
                        }}
                    >
                        <span className="relative flex h-2 w-2">
                            {(status === 'connected' || status === 'connecting') && (
                                <span
                                    className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                                    style={{
                                        backgroundColor: status === 'connected' ? theme.success : theme.warning
                                    }}
                                />
                            )}
                            <span
                                className="relative inline-flex rounded-full h-2 w-2"
                                style={{
                                    backgroundColor: status === 'connected' ? theme.success :
                                        status === 'connecting' ? theme.warning :
                                            status === 'error' ? theme.error : theme.textMuted
                                }}
                            />
                        </span>
                        {status === 'idle' ? 'Ready' : status.charAt(0).toUpperCase() + status.slice(1)}
                    </div>
                </div>

                {/* Voice Visualizer */}
                <div className="relative mb-6">
                    {/* Outer glow ring */}
                    <div
                        className={`absolute inset-0 rounded-full transition-all duration-300 ${isActive ? 'opacity-20' : 'opacity-0'}`}
                        style={{
                            backgroundColor: theme.accentPrimary,
                            transform: `scale(${1.2 + volume * 0.8})`,
                            filter: 'blur(30px)'
                        }}
                    />

                    {/* Pulse ring when active */}
                    {isActive && (
                        <div
                            className="absolute inset-0 rounded-full animate-pulse-ring"
                            style={{
                                border: `2px solid ${theme.accentPrimary}40`
                            }}
                        />
                    )}

                    <div
                        className="relative w-36 h-36 rounded-full flex items-center justify-center border-2 transition-all duration-150"
                        style={{
                            backgroundColor: isActive ? `${theme.accentPrimary}10` : theme.bgInput,
                            borderColor: isActive ? `${theme.accentPrimary}50` : theme.border,
                            transform: `scale(${1 + volume * 0.15})`,
                            boxShadow: isActive ? `0 0 40px ${theme.accentPrimary}30` : 'none'
                        }}
                    >
                        {status === 'connecting' ? (
                            <Activity className="w-12 h-12 animate-pulse" style={{ color: theme.accentPrimary }} />
                        ) : isActive ? (
                            <div className="flex items-end justify-center gap-1.5 h-14">
                                {[...Array(5)].map((_, i) => (
                                    <div
                                        key={i}
                                        className="w-2 rounded-full transition-all duration-75"
                                        style={{
                                            backgroundColor: theme.accentPrimary,
                                            height: `${14 + volume * 45 + Math.sin(Date.now() / 100 + i * 0.8) * 10}px`,
                                        }}
                                    />
                                ))}
                            </div>
                        ) : (
                            <Mic className="w-12 h-12 transition-all duration-300" style={{ color: theme.textMuted }} />
                        )}
                    </div>
                </div>

                {/* Title */}
                <h2 className="text-2xl font-semibold mb-2 transition-all duration-300" style={{ color: theme.textPrimary }}>
                    {isActive ? 'Maya is listening...' : 'Voice Scheduling'}
                </h2>
                <p className="text-sm text-center mb-6 max-w-xs transition-all duration-300" style={{ color: theme.textSecondary }}>
                    {isActive ? 'Speak naturally to schedule your appointment' : 'AI-powered dental appointment scheduling'}
                </p>

                {/* Action Button */}
                {!isActive ? (
                    <button
                        onClick={startSession}
                        className="group flex items-center gap-2 px-8 py-3.5 font-medium rounded-xl transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]"
                        style={{
                            backgroundColor: theme.accentPrimary,
                            color: theme.textInverse,
                            boxShadow: `0 4px 20px ${theme.accentPrimary}40`
                        }}
                    >
                        <Mic className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" />
                        Start Call
                    </button>
                ) : (
                    <button
                        onClick={endSession}
                        className="group flex items-center gap-2 px-8 py-3.5 font-medium rounded-xl border transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]"
                        style={{ backgroundColor: theme.errorBg, color: theme.error, borderColor: `${theme.error}40` }}
                    >
                        <PhoneOff className="w-5 h-5 transition-transform duration-300 group-hover:rotate-12" />
                        End Call
                    </button>
                )}

                {/* Quick Info */}
                <div className="flex gap-4 mt-8 text-xs" style={{ color: theme.textMuted }}>
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all duration-300 hover:scale-105" style={{ backgroundColor: `${theme.textPrimary}05` }}>
                        <MapPin className="w-3.5 h-3.5" style={{ color: theme.accentPrimary }} />
                        2 Locations
                    </div>
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all duration-300 hover:scale-105" style={{ backgroundColor: `${theme.textPrimary}05` }}>
                        <Clock className="w-3.5 h-3.5" style={{ color: theme.accentPrimary }} />
                        Live Scheduling
                    </div>
                </div>
            </div>

            {/* Right Panel - Live Transcript */}
            <div
                className={`lg:w-96 rounded-2xl border flex flex-col max-h-[600px] transition-all duration-300 ${showTranscript ? 'w-full opacity-100 translate-x-0' : 'w-0 opacity-0 translate-x-8 overflow-hidden lg:hidden'}`}
                style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}
            >
                <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: theme.border }}>
                    <h3 className="text-sm font-semibold" style={{ color: theme.textPrimary }}>Live Transcript</h3>
                    <span className="text-xs px-2 py-0.5 rounded-md" style={{ color: theme.textMuted, backgroundColor: `${theme.textPrimary}05` }}>
                        {transcript.length} messages
                    </span>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {transcript.length === 0 ? (
                        <p className="text-sm text-center py-8" style={{ color: theme.textMuted }}>
                            Transcript will appear here when you start a call...
                        </p>
                    ) : (
                        transcript.map((msg, idx) => (
                            <div
                                key={msg.id}
                                className="text-sm animate-slide-up rounded-lg p-2 transition-all duration-200 hover:scale-[1.01]"
                                style={{
                                    color: msg.role === 'system' ? theme.textMuted :
                                        msg.role === 'maya' ? theme.textPrimary : theme.textPrimary,
                                    backgroundColor: msg.role === 'system' ? 'transparent' :
                                        msg.role === 'maya' ? `${theme.accentPrimary}08` : `${theme.info}08`,
                                    animationDelay: `${Math.min(idx * 30, 150)}ms`
                                }}
                            >
                                <span className="text-xs mr-2" style={{ color: theme.textMuted }}>{msg.timestamp}</span>
                                {msg.role === 'maya' && <span className="font-medium" style={{ color: theme.accentPrimary }}>Maya: </span>}
                                {msg.role === 'user' && <span className="font-medium" style={{ color: theme.info }}>You: </span>}
                                {parseMarkdown(msg.text)}
                            </div>
                        ))
                    )}
                    <div ref={transcriptEndRef} />
                </div>

                {/* Clear button */}
                {transcript.length > 0 && !isActive && (
                    <div className="px-4 py-3 border-t" style={{ borderColor: theme.border }}>
                        <button
                            onClick={() => setTranscript([])}
                            className="w-full text-xs py-2 rounded-lg transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
                            style={{ color: theme.textSecondary, backgroundColor: `${theme.textPrimary}05` }}
                        >
                            Clear Transcript
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
