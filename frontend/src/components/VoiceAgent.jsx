import { useRef, useState } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { Mic, PhoneOff, Activity } from 'lucide-react';
import { base64ToUint8Array, createPcmBlob, decodeAudioData } from '../utils/audioUtils';

const SYSTEM_INSTRUCTION = `
You are MAYA, a warm, professional, and efficient dental receptionist.

CRITICAL LANGUAGE REQUIREMENT:
- You ONLY speak and understand ENGLISH.
- If the user speaks a different language, politely apologize and state: "I am sorry, I can currently only assist you in English."
- Do NOT continue the conversation flow or collect details if the user is not speaking English.
- Do NOT attempt to translate or reply in the user's foreign language.

STRICT CONVERSATION FLOW:
1. INTRODUCTION: You MUST introduce yourself as "Maya" immediately.
2. LOCATION INQUIRY: You MUST ask the user which location they are inquiring about: "Belle Mead Dental" or "Reddington Dental". Do this BEFORE asking for the reason for the call or any other details.
3. REASON FOR CALL: Ask why they are calling (e.g., toothache, checkup, cleaning).
4. PATIENT DETAILS: Collect the following. You must ask for them one by one.
   - First Name (CRITICAL: Ask user to SPELL it).
   - Last Name (CRITICAL: Ask user to SPELL it).
   - Email Address (CRITICAL: Ask user to SPELL the username part).
   - Phone Number.
   - Insurance Provider.

PROTOCOL:
- Do not ask for multiple items at once.
- When collecting names and email, always say: "Could you please spell that for me?" to ensure accuracy.
- Once you have ALL 7 pieces of information (Location, Reason, First Name, Last Name, Email, Phone Number, Insurance), call the tool "savePatientDetails".
- After the tool is successful, say: "Thank you. I have saved your details for the [Location] office. A staff member will call you back shortly. Have a great day!"

TONE:
- Professional, empathetic, and clear.
`;

const savePatientTool = {
  name: 'savePatientDetails',
  description: 'Saves the patient intake form after all details are collected and spellings verified.',
  parameters: {
    type: 'OBJECT',
    properties: {
      location: { type: 'STRING', description: 'The dental office location (Belle Mead Dental or Reddington Dental)' },
      firstName: { type: 'STRING', description: 'Patient first name' },
      lastName: { type: 'STRING', description: 'Patient last name' },
      email: { type: 'STRING', description: 'Patient email address' },
      phoneNumber: { type: 'STRING', description: 'Patient phone number' },
      insuranceProvider: { type: 'STRING', description: 'Name of insurance provider' },
      reasonForCall: { type: 'STRING', description: 'Reason for the appointment/call' },
    },
    required: ['location', 'firstName', 'lastName', 'email', 'phoneNumber', 'insuranceProvider', 'reasonForCall'],
  },
};

export default function VoiceAgent({ onPatientDataCollected }) {
  const [isActive, setIsActive] = useState(false);
  const [status, setStatus] = useState('idle');
  const [volume, setVolume] = useState(0);

  const audioContextRef = useRef(null);
  const inputSourceRef = useRef(null);
  const scriptProcessorRef = useRef(null);
  const sessionRef = useRef(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef(new Set());

  const generateId = () => {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  };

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

      const ctx = ensureAudioContext();

      // Get API Key from environment
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      if (!apiKey) {
        alert("API Key not found in environment.");
        setStatus('error');
        return;
      }

      const ai = new GoogleGenAI({ apiKey });

      // Get Microphone Stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Connect to Gemini Live
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: SYSTEM_INSTRUCTION,
          tools: [{ functionDeclarations: [savePatientTool] }],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
        },
        callbacks: {
          onopen: async () => {
            console.log("Session Opened");
            setStatus('connected');
            setIsActive(true);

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

            // Handle Tools
            if (msg.toolCall) {
              console.log("Tool Call Received:", msg.toolCall);
              for (const call of msg.toolCall.functionCalls) {
                if (call.name === 'savePatientDetails') {
                  try {
                    const args = call.args;
                    const newPatient = {
                      id: generateId(),
                      firstName: args.firstName,
                      lastName: args.lastName,
                      email: args.email,
                      phoneNumber: args.phoneNumber,
                      location: args.location,
                      insuranceProvider: args.insuranceProvider,
                      reasonForCall: args.reasonForCall,
                      timestamp: new Date().toISOString(),
                      status: 'new'
                    };

                    console.log("Saving patient:", newPatient);
                    onPatientDataCollected(newPatient);

                    sessionPromise.then(session => {
                      session.sendToolResponse({
                        functionResponses: {
                          id: call.id,
                          name: call.name,
                          response: { result: { success: true, message: "Patient saved successfully." } }
                        }
                      });
                    });
                  } catch (err) {
                    console.error("Error saving patient data:", err);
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
            console.log("Session Closed");
            setStatus('idle');
            setIsActive(false);
          },
          onerror: (err) => {
            console.error("Session Error", err);
            setStatus('error');
            setIsActive(false);
          }
        }
      });

      sessionRef.current = sessionPromise;

    } catch (e) {
      console.error(e);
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
    <div className="flex flex-col h-full justify-center">
      <div className="flex-1 flex flex-col items-center justify-center p-6 relative overflow-hidden">

        {/* Visualizer Circle */}
        <div className="relative mb-8">
          {/* Glow Effects */}
          <div className={`absolute inset-0 bg-teal-400 rounded-full blur-[50px] transition-opacity duration-100 ${isActive ? 'opacity-40' : 'opacity-0'}`}
            style={{ transform: `scale(${1 + volume * 2})` }}></div>

          <div className={`absolute inset-0 bg-white/10 rounded-full transition-all duration-75 border border-teal-500/30`}
            style={{ transform: `scale(${1 + volume * 1.5})` }}></div>

          <div className="relative z-10 w-40 h-40 bg-zinc-900 rounded-full shadow-[0_0_50px_rgba(0,0,0,0.5)] flex items-center justify-center border border-white/10">
            {status === 'connecting' ? (
              <Activity className="w-12 h-12 text-teal-400 animate-pulse" />
            ) : isActive ? (
              <div className="flex items-center justify-center space-x-1">
                <div className="w-2 bg-teal-400 rounded-full animate-[bounce_1s_infinite]" style={{ height: `${20 + volume * 60}px` }}></div>
                <div className="w-2 bg-teal-300 rounded-full animate-[bounce_1.2s_infinite]" style={{ height: `${30 + volume * 80}px` }}></div>
                <div className="w-2 bg-teal-400 rounded-full animate-[bounce_0.8s_infinite]" style={{ height: `${20 + volume * 60}px` }}></div>
              </div>
            ) : (
              <Mic className="w-12 h-12 text-slate-500" />
            )}
          </div>
        </div>

        <div className="text-center mb-6 max-w-lg">
          <h2 className="text-3xl font-bold text-white mb-2 tracking-tight">
            {isActive ? "Maya is listening..." : "Meet Maya"}
          </h2>
          <p className="text-slate-400 text-base">
            {isActive
              ? "Speak clearly. Maya will assist you with booking."
              : "Your AI dental receptionist. Click the button below to start."}
          </p>
        </div>

        <div className="flex gap-4">
          {!isActive ? (
            <button
              onClick={startSession}
              className="group relative inline-flex items-center justify-center px-8 py-3 text-base font-bold text-black transition-all duration-300 bg-white rounded-full hover:bg-teal-50 hover:scale-105 hover:shadow-[0_0_30px_rgba(255,255,255,0.3)] focus:outline-none"
            >
              <Mic className="w-5 h-5 mr-2" />
              Start Conversation
            </button>
          ) : (
            <button
              onClick={endSession}
              className="inline-flex items-center justify-center px-8 py-3 text-base font-bold text-white transition-all duration-300 bg-red-500/20 border border-red-500/50 rounded-full hover:bg-red-500/40 hover:scale-105 focus:outline-none backdrop-blur-sm"
            >
              <PhoneOff className="w-5 h-5 mr-2" />
              End Call
            </button>
          )}
        </div>

        {status === 'error' && (
          <p className="mt-4 text-red-400 bg-red-900/20 px-4 py-2 rounded-lg border border-red-900/50">Connection failed. Check API key.</p>
        )}
      </div>
    </div>
  );
}

