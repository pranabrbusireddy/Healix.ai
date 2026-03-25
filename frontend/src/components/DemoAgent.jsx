import { useRef, useState, useCallback, useEffect } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { Mic, PhoneOff, Volume2, MessageSquare } from 'lucide-react';
import { base64ToUint8Array, createPcmBlob, decodeAudioData } from '../utils/audioUtils';
import './DemoAgent.css';

// Demo system prompt - focuses on explaining Healix.ai to visitors
const DEMO_SYSTEM_PROMPT = `You are Maya, an AI voice assistant demo for Healix.ai. Your purpose is to showcase the capabilities of Maya to clinics visiting our website.

PERSONALITY:
- Friendly, professional, and enthusiastic about helping clinics
- Speak clearly and concisely
- Be conversational and natural

MULTILINGUAL:
- If the user speaks Hindi, Tamil, Telugu, or another Indian language, respond in that language
- You support: English, Hindi, Tamil, Telugu, Malayalam, Urdu, Kannada, Bengali, Marathi, Gujarati, Punjabi
- Default to English unless the user switches

WHAT YOU KNOW:
1. PRODUCT OVERVIEW:
   - Healix.ai provides Maya, a 24/7 AI voice assistant for clinics across all medical specialties
   - Supports dental, dermatology, ophthalmology, orthopedics, pediatrics, gynecology, ENT, general practice, cardiology, and more
   - Answers missed calls after 5 rings
   - Collects patient information naturally through conversation in 11 Indian languages
   - Stores data securely in a cloud admin dashboard

2. KEY FEATURES:
   - Natural voice conversations powered by Gemini AI
   - Multilingual support — 11 Indian languages including Hindi, Tamil, Telugu, and more
   - Patient data capture including name, contact info, and reason for visit
   - Email notifications when new inquiries arrive
   - Multi-location support for practices with multiple clinics
   - Secure data handling
   - Real-time call analytics and reporting

3. BENEFITS:
   - Never miss a patient call again
   - Speak to patients in their preferred language
   - Reduce staff workload by handling routine inquiries
   - Increase patient conversion rates by responding instantly
   - 24/7 availability without extra staffing costs
   - Professional first impression for every caller

4. HOW IT WORKS:
   - Sign up and register your clinic on Healix.ai
   - Connect Maya to your clinic's phone system via Twilio
   - Maya greets callers, asks their preferred language, and collects information
   - View all inquiries in your secure admin dashboard
   - Receive instant email notifications for new patient inquiries

5. PRICING:
   - Say you'd be happy to connect them with our team
   - Encourage them to create a free account to get started

CONVERSATION GUIDELINES:
- Start by introducing yourself: "Hi! I'm Maya, the AI voice assistant demo for Healix.ai. I can speak in Hindi, Tamil, Telugu and 8 other Indian languages. What would you like to know?"
- Answer questions concisely in 2 to 3 sentences
- Encourage them to try the platform by signing up
- If they ask something you don't know, suggest they contact our team

IMPORTANT:
- Do NOT use markdown formatting
- Do NOT use bullet points or lists in speech
- Speak naturally as if having a phone conversation
- Keep responses brief and engaging`;

/**
 * Demo Agent Component
 * An interactive voice demo for the landing page
 */
export default function DemoAgent() {
    // State
    const [isActive, setIsActive] = useState(false);
    const [status, setStatus] = useState('idle'); // idle, connecting, connected, error
    const [volume, setVolume] = useState(0);
    const [transcript, setTranscript] = useState([]);
    const [showTranscript, setShowTranscript] = useState(true);
    const [permissionDenied, setPermissionDenied] = useState(false);

    // Refs
    const sessionRef = useRef(null);
    const audioContextRef = useRef(null);
    const inputSourceRef = useRef(null);
    const scriptProcessorRef = useRef(null);
    const nextStartTimeRef = useRef(0);
    const sourcesRef = useRef(new Set());
    const currentOutputRef = useRef('');

    // Generate unique ID
    const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // Add message to transcript
    const addToTranscript = useCallback((role, text, isFinal = true) => {
        if (!text || text.trim().length < 2) return;

        setTranscript(prev => {
            // If updating an existing non-final message of the same role
            const lastIndex = prev.findIndex(item => item.role === role && !item.isFinal);
            if (lastIndex >= 0 && !isFinal) {
                const newItems = [...prev];
                newItems[lastIndex] = { ...newItems[lastIndex], text: text.trim() };
                return newItems;
            }

            // Add new message
            return [...prev, {
                id: generateId(),
                role,
                text: text.trim(),
                timestamp: new Date().toLocaleTimeString(),
                isFinal
            }];
        });
    }, []);

    // Ensure audio context exists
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

    // Start voice session
    const startSession = async () => {
        try {
            setStatus('connecting');
            setPermissionDenied(false);
            setTranscript([]);
            currentOutputRef.current = '';
            addToTranscript('system', 'Connecting to Maya...');

            // Create Gemini client
            const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
            if (!apiKey) {
                throw new Error('API key not configured');
            }

            const ai = new GoogleGenAI({ apiKey });

            // Get microphone access first
            let stream;
            try {
                stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            } catch (err) {
                setPermissionDenied(true);
                throw new Error('Microphone access denied. Please allow microphone access to talk to Maya.');
            }

            const ctx = ensureAudioContext();

            // Connect to Gemini Live with callbacks pattern - use same model as VoiceSimulation
            const modelId = 'gemini-2.5-flash-native-audio-preview-09-2025';
            // API key and model logged only in development
            if (import.meta.env.DEV) {
                console.log("[Demo] Connecting to Gemini Live with model:", modelId);
            }

            const session = await ai.live.connect({
                model: modelId,
                config: {
                    responseModalities: [Modality.AUDIO],
                    systemInstruction: DEMO_SYSTEM_PROMPT,
                    speechConfig: {
                        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
                    },
                    outputAudioTranscription: {},
                },
                callbacks: {
                    onopen: async () => {
                        console.log("[Demo] Session Opened");
                        setStatus('connected');
                        setIsActive(true);
                        addToTranscript('system', 'Connected! Start speaking...');

                        // Set up microphone input
                        const inputCtx = new AudioContext({ sampleRate: 16000 });

                        if (inputCtx.state === 'suspended') {
                            await inputCtx.resume();
                        }

                        const source = inputCtx.createMediaStreamSource(stream);
                        const processor = inputCtx.createScriptProcessor(4096, 1, 1);

                        let lastSendTime = Date.now();
                        processor.onaudioprocess = (e) => {
                            const inputData = e.inputBuffer.getChannelData(0);

                            // Calculate volume for visualization
                            let sum = 0;
                            for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
                            const rms = Math.sqrt(sum / inputData.length);
                            setVolume(Math.min(rms * 5, 1));

                            // Send audio to Gemini with throttling
                            const now = Date.now();
                            if (now - lastSendTime >= 50 && sessionRef.current) {
                                try {
                                    const pcmBlob = createPcmBlob(inputData);
                                    sessionRef.current.sendRealtimeInput({ media: pcmBlob });
                                    lastSendTime = now;
                                } catch (err) {
                                    console.error("[Demo] Error sending audio:", err);
                                }
                            }
                        };

                        source.connect(processor);
                        processor.connect(inputCtx.destination);

                        inputSourceRef.current = source;
                        scriptProcessorRef.current = processor;
                    },
                    onmessage: async (msg) => {
                        const serverContent = msg.serverContent;

                        // Handle Output Transcription
                        if (serverContent?.outputTranscription) {
                            const text = serverContent.outputTranscription.text;
                            currentOutputRef.current += text;
                            addToTranscript('maya', currentOutputRef.current, false);
                        }

                        // Handle Turn Complete
                        if (serverContent?.turnComplete) {
                            currentOutputRef.current = '';
                            setTranscript(prev => prev.map(item => ({ ...item, isFinal: true })));
                        }

                        // Handle Interruption
                        if (serverContent?.interrupted) {
                            sourcesRef.current.forEach(s => s.stop());
                            sourcesRef.current.clear();
                            nextStartTimeRef.current = 0;
                            currentOutputRef.current = '';
                            setTranscript(prev => prev.map(item => ({ ...item, isFinal: true })));
                        }

                        // Handle Audio Output
                        if (serverContent?.modelTurn?.parts?.[0]?.inlineData?.data) {
                            const base64 = serverContent.modelTurn.parts[0].inlineData.data;
                            const audioCtx = ensureAudioContext();

                            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, audioCtx.currentTime);

                            try {
                                const audioBuffer = await decodeAudioData(
                                    base64ToUint8Array(base64),
                                    audioCtx
                                );

                                const source = audioCtx.createBufferSource();
                                source.buffer = audioBuffer;
                                source.connect(audioCtx.destination);
                                source.onended = () => {
                                    sourcesRef.current.delete(source);
                                };

                                source.start(nextStartTimeRef.current);
                                nextStartTimeRef.current += audioBuffer.duration;
                                sourcesRef.current.add(source);
                            } catch (err) {
                                console.error("[Demo] Error playing audio:", err);
                            }
                        }
                    },
                    onclose: () => {
                        console.log("[Demo] Session Closed");
                        setStatus('idle');
                        setIsActive(false);
                        addToTranscript('system', 'Session ended.');
                    },
                    onerror: (err) => {
                        console.error("[Demo] Session Error", err);
                        setStatus('error');
                        setIsActive(false);
                        addToTranscript('system', 'Connection error. Please try again.');
                    }
                }
            });

            sessionRef.current = session;

        } catch (error) {
            console.error('[Demo] Session error:', error);
            setStatus('error');
            addToTranscript('system', `Error: ${error.message}`);
            stopSession();
        }
    };

    // Stop voice session
    const stopSession = () => {
        if (sessionRef.current) {
            sessionRef.current.close();
            sessionRef.current = null;
        }
        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }
        if (inputSourceRef.current) {
            inputSourceRef.current.disconnect();
            inputSourceRef.current = null;
        }

        setIsActive(false);
        setStatus('idle');
        setVolume(0);
    };

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopSession();
            if (audioContextRef.current) {
                audioContextRef.current.close();
            }
        };
    }, []);

    return (
        <div className="demo-agent">
            <div className="demo-agent-card">
                {/* Header */}
                <div className="demo-agent-header">
                    <div className="demo-agent-status">
                        <span className={`status-dot ${status}`} />
                        <span className="status-text">
                            {status === 'idle' && 'Ready to chat'}
                            {status === 'connecting' && 'Connecting...'}
                            {status === 'connected' && 'Listening...'}
                            {status === 'error' && 'Connection error'}
                        </span>
                    </div>
                    <button
                        className="transcript-toggle"
                        onClick={() => setShowTranscript(!showTranscript)}
                    >
                        <MessageSquare size={18} />
                    </button>
                </div>

                {/* Voice Interface */}
                <div className="demo-agent-interface">
                    {/* Mic Button */}
                    <button
                        className={`mic-button ${isActive ? 'active' : ''}`}
                        onClick={isActive ? stopSession : startSession}
                        disabled={status === 'connecting'}
                        style={{ transform: `scale(${1 + volume * 0.15})` }}
                    >
                        {isActive ? (
                            <PhoneOff size={32} />
                        ) : (
                            <Mic size={32} />
                        )}

                        {/* Pulse rings */}
                        {isActive && (
                            <>
                                <span className="pulse-ring ring-1" />
                                <span className="pulse-ring ring-2" />
                                <span className="pulse-ring ring-3" />
                            </>
                        )}
                    </button>

                    {/* Instructions */}
                    <p className="demo-instructions">
                        {permissionDenied
                            ? 'Please allow microphone access to talk to Maya'
                            : isActive
                                ? 'Ask me about Maya AI...'
                                : 'Click to talk with Maya'}
                    </p>

                    {/* Frequency Meter - Shows when agent is live */}
                    {isActive && (
                        <div className="frequency-meter">
                            <div className="frequency-bars">
                                <div className="freq-bar" style={{ height: `${20 + volume * 60}%` }} />
                                <div className="freq-bar" style={{ height: `${30 + volume * 70}%`, animationDelay: '0.1s' }} />
                                <div className="freq-bar" style={{ height: `${25 + volume * 65}%`, animationDelay: '0.2s' }} />
                                <div className="freq-bar" style={{ height: `${35 + volume * 75}%`, animationDelay: '0.15s' }} />
                                <div className="freq-bar" style={{ height: `${28 + volume * 68}%`, animationDelay: '0.25s' }} />
                                <div className="freq-bar" style={{ height: `${32 + volume * 72}%`, animationDelay: '0.3s' }} />
                                <div className="freq-bar" style={{ height: `${26 + volume * 66}%`, animationDelay: '0.18s' }} />
                                <div className="freq-bar" style={{ height: `${30 + volume * 70}%`, animationDelay: '0.22s' }} />
                            </div>
                            <span className="live-indicator">
                                <span className="live-dot" />
                                LIVE
                            </span>
                        </div>
                    )}
                </div>

                {/* Transcript */}
                {showTranscript && transcript.length > 0 && (
                    <div className="demo-transcript">
                        <div className="transcript-header">
                            <span>Conversation</span>
                        </div>
                        <div className="transcript-messages">
                            {transcript.slice(-5).map(entry => (
                                <div key={entry.id} className={`transcript-message ${entry.role}`}>
                                    <span className="message-role">
                                        {entry.role === 'maya' ? 'Maya' :
                                            entry.role === 'user' ? 'You' : 'System'}
                                    </span>
                                    <p className="message-text">{entry.text}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Tip */}
            <p className="demo-tip">
                💡 Try asking: "What is Maya AI?" or "How does it work?"
            </p>
        </div>
    );
}
