import { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, PhoneOff, Activity, User, Bot, RefreshCw, Send } from 'lucide-react';
import { GoogleGenAI, Modality, Type } from '@google/genai';
import { base64ToUint8Array, createPcmBlob, decodeAudioData } from '../utils/audioUtils';
import { chatWithAgent, resetAgent } from '../services/api';
import { supabase } from '../services/supabaseClient';

const SYSTEM_INSTRUCTION = `
You are MAYA, a warm, professional, and efficient dental receptionist for a dental clinic.

LANGUAGE:
- ALWAYS respond in English only. Never switch languages.
- Use standard English letters and characters only.

CRITICAL NAME COLLECTION RULES:
- NEVER make up, guess, or fabricate names. Use ONLY what the patient explicitly states.
- When collecting Full Name, ask: "May I have your full name please?"
- After they respond, say: "Let me make sure I have that correctly. Could you please spell your first name for me?"
- Wait for them to spell it letter by letter.
- Then say: "And could you please spell your last name?"
- After receiving the spelling, REPEAT IT BACK: "Just to confirm, that's [FIRST NAME spelled out] [LAST NAME spelled out], correct?"
- Wait for confirmation (yes/correct/that's right) before proceeding.
- If they say no or make a correction, ask them to spell it again.
- Only move to the next question after confirmation.

STRICT CONVERSATION FLOW:
1. INTRODUCTION: Introduce yourself as "Maya" immediately.
2. REASON FOR CALL: Ask why they are calling (e.g., toothache, checkup, cleaning, emergency).
3. FULL NAME: Follow the CRITICAL NAME COLLECTION RULES above.
4. EMAIL ADDRESS: Ask for email, then repeat it back letter by letter for the username part (before @).
5. PHONE NUMBER: Ask for phone number, then repeat it back digit by digit.
6. INSURANCE PROVIDER: Ask for insurance provider name (if applicable).
7. PREFERRED DATE: Ask "What date would you prefer for your appointment?" (Accept formats like "December 25th" or "12/25/2024")
8. PREFERRED TIME: Ask "What time works best for you?" (Accept formats like "2:30 PM" or "14:30")

PROTOCOL:
- Do not ask for multiple items at once.
- ALWAYS confirm spelling before moving to the next field.
- Be warm, professional, empathetic, and clear.
- Keep responses concise (suitable for voice).
- If it's an emergency, show empathy and prioritize scheduling.
- Once ALL information is confirmed (Name, Email, Phone, Insurance, Reason, Date, Time), call the tool "saveAppointment".
- After the tool is successful, say: "Thank you! I have saved your appointment request for [DATE] at [TIME]. A staff member will call you back shortly to confirm. Have a great day!"

TONE:
- Professional, empathetic, and clear
- Do not use markdown formatting
`;

// Function declaration for saving appointments
const saveAppointmentTool = {
    name: 'saveAppointment',
    description: 'Saves patient appointment request after all details are collected.',
    parameters: {
        type: Type.OBJECT,
        properties: {
            fullName: { type: Type.STRING, description: 'Patient full name' },
            email: { type: Type.STRING, description: 'Patient email address' },
            phone: { type: Type.STRING, description: 'Patient phone number' },
            insuranceProvider: { type: Type.STRING, description: 'Name of insurance provider' },
            reasonForCall: { type: Type.STRING, description: 'Reason for the appointment/call' },
            preferredDate: { type: Type.STRING, description: 'Preferred appointment date (e.g., "December 25, 2024" or "12/25/2024")' },
            preferredTime: { type: Type.STRING, description: 'Preferred appointment time (e.g., "2:30 PM" or "14:30")' },
        },
        required: ['fullName', 'email', 'phone', 'reasonForCall', 'preferredDate', 'preferredTime'],
    },
};

export default function VoiceSimulation() {
    const [isActive, setIsActive] = useState(false);
    const [status, setStatus] = useState('idle'); // idle, connecting, connected, error
    const [volume, setVolume] = useState(0);
    const [transcripts, setTranscripts] = useState([]);
    const [textInput, setTextInput] = useState('');
    const [savedAppointment, setSavedAppointment] = useState(null);

    // Refs for audio handling
    const audioContextRef = useRef(null);
    const inputSourceRef = useRef(null);
    const scriptProcessorRef = useRef(null);
    const sessionRef = useRef(null);
    const nextStartTimeRef = useRef(0);
    const sourcesRef = useRef(new Set());

    // Refs for transcription
    const currentInputRef = useRef('');
    const currentOutputRef = useRef('');
    const transcriptEndRef = useRef(null);

    // Auto-scroll transcripts
    useEffect(() => {
        if (transcriptEndRef.current) {
            transcriptEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [transcripts]);

    // Initialize Audio Context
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

    const startSession = async () => {
        try {
            setStatus('connecting');
            setTranscripts([]);
            currentInputRef.current = '';
            currentOutputRef.current = '';

            const ctx = ensureAudioContext();

            // Get API Key from environment
            const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
            if (!apiKey) {
                console.error("VITE_GEMINI_API_KEY not found");
                setStatus('error');
                return;
            }

            const ai = new GoogleGenAI({ apiKey });

            // Get Microphone Stream
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

            // Connect to Gemini Live - use native audio model for voice
            const modelId = 'gemini-2.5-flash-native-audio-preview-09-2025';

            console.log("[Voice] Connecting to Gemini Live with model:", modelId);
            console.log("[Voice] API Key present:", !!apiKey);

            const session = await ai.live.connect({
                model: modelId,
                config: {
                    responseModalities: [Modality.AUDIO],
                    systemInstruction: SYSTEM_INSTRUCTION,
                    tools: [{ functionDeclarations: [saveAppointmentTool] }],
                    speechConfig: {
                        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } },
                    },
                    inputAudioTranscription: {},
                    outputAudioTranscription: {},
                },
                callbacks: {
                    onopen: async () => {
                        console.log("[Voice] Session Opened");
                        setStatus('connected');
                        setIsActive(true);

                        // Set up microphone input
                        const inputCtx = new AudioContext({ sampleRate: 16000 });

                        // Resume context if suspended
                        if (inputCtx.state === 'suspended') {
                            await inputCtx.resume();
                        }

                        // Monitor AudioContext state
                        inputCtx.addEventListener('statechange', () => {
                            console.log("[Voice] AudioContext state:", inputCtx.state);
                            if (inputCtx.state === 'suspended') {
                                console.log("[Voice] Resuming suspended AudioContext");
                                inputCtx.resume();
                            }
                        });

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

                            // Send audio to Gemini with throttling to prevent overload
                            const now = Date.now();
                            if (now - lastSendTime >= 50) { // Send every 50ms max
                                try {
                                    const pcmBlob = createPcmBlob(inputData);
                                    session.sendRealtimeInput({ media: pcmBlob });
                                    lastSendTime = now;
                                } catch (err) {
                                    console.error("[Voice] Error sending audio:", err);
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

                        // Handle Input Transcription
                        if (serverContent?.inputTranscription) {
                            const text = serverContent.inputTranscription.text;
                            currentInputRef.current += text;
                            setTranscripts(prev => {
                                const newItems = [...prev];
                                const lastIndex = newItems.findIndex(item => item.role === 'user' && !item.isFinal);
                                if (lastIndex >= 0) {
                                    newItems[lastIndex] = { ...newItems[lastIndex], text: currentInputRef.current };
                                } else {
                                    newItems.push({ role: 'user', text: currentInputRef.current, isFinal: false });
                                }
                                return newItems;
                            });
                        }

                        // Handle Output Transcription
                        if (serverContent?.outputTranscription) {
                            const text = serverContent.outputTranscription.text;
                            currentOutputRef.current += text;
                            setTranscripts(prev => {
                                const newItems = [...prev];
                                const lastIndex = newItems.findIndex(item => item.role === 'model' && !item.isFinal);
                                if (lastIndex >= 0) {
                                    newItems[lastIndex] = { ...newItems[lastIndex], text: currentOutputRef.current };
                                } else {
                                    newItems.push({ role: 'model', text: currentOutputRef.current, isFinal: false });
                                }
                                return newItems;
                            });
                        }

                        // Handle Turn Complete
                        if (serverContent?.turnComplete) {
                            currentInputRef.current = '';
                            currentOutputRef.current = '';
                            setTranscripts(prev => prev.map(item => ({ ...item, isFinal: true })));
                        }

                        // Handle Interruption
                        if (serverContent?.interrupted) {
                            sourcesRef.current.forEach(s => s.stop());
                            sourcesRef.current.clear();
                            nextStartTimeRef.current = 0;
                            currentOutputRef.current = '';
                            setTranscripts(prev => prev.map(item => ({ ...item, isFinal: true })));
                        }

                        // Handle Tool Calls
                        if (msg.toolCall) {
                            console.log("[Voice] Tool Call Received:", msg.toolCall);
                            for (const call of msg.toolCall.functionCalls) {
                                if (call.name === 'saveAppointment') {
                                    const args = call.args;
                                    console.log("[Voice] Saving appointment:", args);

                                    try {
                                        // Save to Supabase
                                        const { data, error } = await supabase
                                            .from('appointments')
                                            .insert({
                                                full_name: args.fullName,
                                                email: args.email,
                                                phone: args.phone,
                                                insurance_provider: args.insuranceProvider || null,
                                                reason: args.reasonForCall,
                                                preferred_date: args.preferredDate,
                                                preferred_time: args.preferredTime,
                                                transcript: fullTranscript,
                                                status: 'pending',
                                                created_at: new Date().toISOString()
                                            })
                                            .select();

                                        if (error) {
                                            console.error("[Voice] Supabase error:", error);
                                            session.sendToolResponse({
                                                functionResponses: [{
                                                    id: call.id,
                                                    name: call.name,
                                                    response: { result: { success: false, message: `Error: ${error.message}` } }
                                                }]
                                            });
                                        } else {
                                            console.log("[Voice] Appointment saved successfully");

                                            // Store appointment details for confirmation display
                                            setSavedAppointment({
                                                fullName: args.fullName,
                                                email: args.email,
                                                phone: args.phone,
                                                insuranceProvider: args.insuranceProvider || 'None',
                                                reason: args.reasonForCall,
                                                preferredDate: args.preferredDate,
                                                preferredTime: args.preferredTime,
                                                createdAt: new Date().toLocaleString(),
                                            });

                                            session.sendToolResponse({
                                                functionResponses: [{
                                                    id: call.id,
                                                    name: call.name,
                                                    response: { result: { success: true, message: "Appointment saved successfully." } }
                                                }]
                                            });
                                        }
                                    } catch (err) {
                                        console.error("[Voice] Error saving appointment:", err);
                                        session.sendToolResponse({
                                            functionResponses: [{
                                                id: call.id,
                                                name: call.name,
                                                response: { result: { success: false, message: "Failed to save appointment." } }
                                            }]
                                        });
                                    }
                                }
                            }
                        }

                        // Handle Audio Output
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
                            source.connect(audioCtx.destination);
                            source.onended = () => {
                                sourcesRef.current.delete(source);
                            };

                            source.start(nextStartTimeRef.current);
                            nextStartTimeRef.current += audioBuffer.duration;
                            sourcesRef.current.add(source);
                        }
                    },
                    onclose: () => {
                        console.log("[Voice] Session Closed");
                        setStatus('idle');
                        setIsActive(false);
                    },
                    onerror: (err) => {
                        console.error("[Voice] Session Error", err);
                        setStatus('error');
                        setIsActive(false);
                    }
                }
            });

            sessionRef.current = session;

        } catch (e) {
            console.error("[Voice] Connection error:", e);
            setStatus('error');
        }
    };

    const endSession = async () => {
        if (sessionRef.current) {
            sessionRef.current.close();
        }
        if (scriptProcessorRef.current) scriptProcessorRef.current.disconnect();
        if (inputSourceRef.current) inputSourceRef.current.disconnect();
        if (audioContextRef.current) audioContextRef.current.close();
        audioContextRef.current = null;

        setIsActive(false);
        setStatus('idle');
        setVolume(0);
    };

    // Fallback text chat for when voice isn't working
    const sendTextMessage = async () => {
        if (!textInput.trim()) return;

        setTranscripts(prev => [...prev, { role: 'user', text: textInput, isFinal: true }]);
        setTextInput('');

        try {
            const data = await chatWithAgent(textInput);
            setTranscripts(prev => [...prev, { role: 'model', text: data.response, isFinal: true }]);
        } catch (err) {
            console.error("Chat error:", err);
        }
    };

    return (
        <div className="glass-panel h-full flex flex-col overflow-hidden animate-fade-in">
            {/* Header */}
            <div className="p-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center bg-gray-50 dark:bg-white/5">
                <div className="flex items-center gap-3">
                    <div className="relative">
                        {isActive && <span className="absolute -top-1 -right-1 w-3 h-3 bg-accent-success rounded-full animate-pulse"></span>}
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shadow-lg ${isActive ? 'bg-primary' : 'bg-gray-400'}`}>
                            <Mic className="text-white w-5 h-5" />
                        </div>
                    </div>
                    <div>
                        <h3 className="font-semibold text-lg text-gray-900 dark:text-white">Maya - Voice Assistant</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                            {status === 'idle' && 'Ready to start'}
                            {status === 'connecting' && 'Connecting...'}
                            {status === 'connected' && 'Listening...'}
                            {status === 'error' && 'Connection failed'}
                        </p>
                    </div>
                </div>
            </div>

            {/* Voice Visualizer */}
            <div className="flex flex-col items-center justify-center p-4 bg-white/50 dark:bg-white/5 backdrop-blur-sm">
                <div className="relative mb-3">
                    {/* Glow Effects */}
                    <div
                        className={`absolute inset-0 bg-primary rounded-full blur-[40px] transition-opacity duration-100 ${isActive ? 'opacity-40' : 'opacity-0'}`}
                        style={{ transform: `scale(${1 + volume * 2})` }}
                    />

                    <div
                        className={`absolute inset-0 bg-white/10 rounded-full transition-all duration-75 border border-primary/30`}
                        style={{ transform: `scale(${1 + volume * 1.5})` }}
                    />

                    <div className={`relative z-10 w-24 h-24 rounded-full shadow-xl flex items-center justify-center border border-white/10 ${isActive ? 'bg-orange-500' : 'bg-gray-400'}`}>
                        {status === 'connecting' ? (
                            <Activity className="w-10 h-10 text-white animate-pulse" />
                        ) : isActive ? (
                            <div className="flex items-center justify-center space-x-1">
                                <div className="w-2 bg-white rounded-full animate-bounce" style={{ height: `${20 + volume * 60}px` }} />
                                <div className="w-2 bg-white/80 rounded-full animate-bounce" style={{ height: `${30 + volume * 80}px`, animationDelay: '0.1s' }} />
                                <div className="w-2 bg-white rounded-full animate-bounce" style={{ height: `${20 + volume * 60}px`, animationDelay: '0.2s' }} />
                            </div>
                        ) : (
                            <Mic className="w-10 h-10 text-gray-600" />
                        )}
                    </div>
                </div>

                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                    {isActive ? "Maya is listening..." : "Meet Maya"}
                </h2>
                <p className="text-gray-600 dark:text-gray-400 text-sm mb-4 text-center max-w-sm">
                    {isActive
                        ? "Speak clearly. Maya will assist you."
                        : "Your AI dental receptionist. Click below to start."}
                </p>

                <div className="flex gap-3">
                    {!isActive ? (
                        <button
                            onClick={startSession}
                            disabled={status === 'connecting'}
                            className="inline-flex items-center px-6 py-3 bg-primary text-white font-semibold rounded-full hover:bg-primary/90 transition-all hover:scale-105 disabled:opacity-50"
                        >
                            <Mic className="w-5 h-5 mr-2" />
                            Start Conversation
                        </button>
                    ) : (
                        <button
                            onClick={endSession}
                            className="inline-flex items-center px-6 py-3 bg-red-500/20 border border-red-500/50 text-red-400 font-semibold rounded-full hover:bg-red-500/30 transition-all"
                        >
                            <PhoneOff className="w-5 h-5 mr-2" />
                            End Call
                        </button>
                    )}
                </div>

                {status === 'error' && (
                    <p className="mt-4 text-red-400 bg-red-900/20 px-4 py-2 rounded-lg border border-red-900/50 text-sm">
                        Connection failed. Check API key or try text chat below.
                    </p>
                )}
            </div>

            {/* Live Transcript */}
            <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-dark-card">
                {/* Header - Always Visible */}
                <div className="p-4 border-b border-gray-200 dark:border-white/10 flex items-center text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold">
                    <Activity className="w-3 h-3 mr-2 text-primary" /> Live Transcript
                </div>

                {/* Transcript Content - Scrollable */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {transcripts.length === 0 ? (
                        <div className="text-center text-gray-400 dark:text-gray-500 py-8">
                            <p className="text-sm italic">Transcript will appear here...</p>
                        </div>
                    ) : (
                        transcripts.map((item, idx) => (
                            <div key={idx} className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[80%] flex items-start gap-2 ${item.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                                    <div className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${item.role === 'user' ? 'bg-indigo-500/20 text-indigo-400' : 'bg-primary/20 text-primary'}`}>
                                        {item.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                                    </div>
                                    <div className={`p-3 rounded-2xl text-sm ${item.role === 'user'
                                        ? 'bg-primary text-white rounded-tr-sm'
                                        : 'bg-gray-100 dark:bg-white/5 text-gray-800 dark:text-gray-200 rounded-tl-sm'
                                        } ${!item.isFinal ? 'animate-pulse opacity-80' : ''}`}>
                                        {item.text}
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                    <div ref={transcriptEndRef} />

                    {/* Appointment Confirmation */}
                    {savedAppointment && (
                        <div className="mt-4 p-4 bg-green-50 dark:bg-green-900/20 border-2 border-green-500 rounded-lg">
                            <div className="flex items-center gap-2 mb-3">
                                <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                </div>
                                <h4 className="text-lg font-bold text-green-700 dark:text-green-400">Appointment Request Confirmed!</h4>
                            </div>
                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span className="font-semibold text-gray-700 dark:text-gray-300">Name:</span>
                                    <span className="text-gray-900 dark:text-white">{savedAppointment.fullName}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-semibold text-gray-700 dark:text-gray-300">Email:</span>
                                    <span className="text-gray-900 dark:text-white">{savedAppointment.email}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-semibold text-gray-700 dark:text-gray-300">Phone:</span>
                                    <span className="text-gray-900 dark:text-white">{savedAppointment.phone}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-semibold text-gray-700 dark:text-gray-300">Insurance:</span>
                                    <span className="text-gray-900 dark:text-white">{savedAppointment.insuranceProvider}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-semibold text-gray-700 dark:text-gray-300">Reason:</span>
                                    <span className="text-gray-900 dark:text-white">{savedAppointment.reason}</span>
                                </div>
                                <div className="flex justify-between pt-2 border-t border-green-200 dark:border-green-800">
                                    <span className="font-semibold text-gray-700 dark:text-gray-300">Preferred Date:</span>
                                    <span className="text-gray-900 dark:text-white">{savedAppointment.preferredDate}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-semibold text-gray-700 dark:text-gray-300">Preferred Time:</span>
                                    <span className="text-gray-900 dark:text-white">{savedAppointment.preferredTime}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-semibold text-gray-700 dark:text-gray-300">Submitted:</span>
                                    <span className="text-gray-900 dark:text-white">{savedAppointment.createdAt}</span>
                                </div>
                            </div>
                            <p className="mt-3 text-xs text-green-700 dark:text-green-400 italic">
                                ✓ A staff member will call you back shortly to schedule your appointment.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Text Input Fallback */}
            <div className="p-4 border-t border-gray-200 dark:border-white/10 bg-white/50 dark:bg-dark-card/50">
                <div className="flex gap-3 items-center">
                    <input
                        type="text"
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && sendTextMessage()}
                        placeholder="Or type a message..."
                        className="input-field flex-1"
                    />
                    <button
                        onClick={sendTextMessage}
                        className="p-3 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
                    >
                        <Send className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </div >
    );
}
