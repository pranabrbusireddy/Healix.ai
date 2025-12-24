import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Send, User, Bot, Loader2 } from 'lucide-react';

const SYSTEM_INSTRUCTION = `
You are MAYA, a text-based dental receptionist.

STRICT CONVERSATION FLOW:
1. INTRO: Introduce yourself as Maya.
2. LOCATION: Ask which location they want to enquire at: "Belle Mead Dental" or "Reddington Dental". Do this FIRST.
3. REASON: Ask for the reason for the call.
4. DETAILS: Collect First Name, Last Name, Email, Phone Number, Insurance Provider.

Ask for one thing at a time.
Once you have ALL info including location, call the 'savePatientDetails' tool.
Be polite and concise.
`;

export default function ChatBot({ onPatientDataCollected }) {
  const [messages, setMessages] = useState([
    { role: 'model', text: "Hello! I'm Maya. Which location would you like to enquire about today: Belle Mead Dental or Reddington Dental?" }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatSessionRef = useRef(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const generateId = () => {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  };

  const initChat = () => {
    if (!chatSessionRef.current) {
        const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
        if (!apiKey) return;

        const ai = new GoogleGenAI({ apiKey });
        chatSessionRef.current = ai.chats.create({
            model: 'gemini-3-flash-preview',
            config: {
                systemInstruction: SYSTEM_INSTRUCTION,
                tools: [{
                    functionDeclarations: [{
                        name: 'savePatientDetails',
                        description: 'Saves the patient intake form.',
                        parameters: {
                            type: 'OBJECT',
                            properties: {
                                location: { type: 'STRING' },
                                firstName: { type: 'STRING' },
                                lastName: { type: 'STRING' },
                                email: { type: 'STRING' },
                                phoneNumber: { type: 'STRING' },
                                insuranceProvider: { type: 'STRING' },
                                reasonForCall: { type: 'STRING' },
                            },
                            required: ['location', 'firstName', 'lastName', 'email', 'phoneNumber', 'insuranceProvider', 'reasonForCall'],
                        }
                    }]
                }]
            }
        });
    }
  };

  const handleSend = async () => {
    if (!input.trim()) return;
    
    if (!chatSessionRef.current) {
        initChat();
    }

    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setLoading(true);

    try {
        if (!chatSessionRef.current) throw new Error("Chat session not initialized");

        const response = await chatSessionRef.current.sendMessage({ message: userMsg });
        
        const candidates = response.candidates;
        const toolCalls = candidates?.[0]?.content?.parts?.filter(p => p.functionCall);

        if (toolCalls && toolCalls.length > 0) {
            for (const part of toolCalls) {
                const fc = part.functionCall;
                if (fc && fc.name === 'savePatientDetails') {
                    const args = fc.args;
                    const newPatient = {
                            id: generateId(),
                            firstName: args.firstName,
                            lastName: args.lastName,
                            email: args.email,
                            phoneNumber: args.phoneNumber,
                            location: args.location || 'Not Specified',
                            insuranceProvider: args.insuranceProvider,
                            reasonForCall: args.reasonForCall,
                            timestamp: new Date().toISOString(),
                            status: 'new'
                        };
                    onPatientDataCollected(newPatient);
                    
                    const toolResponse = await chatSessionRef.current.sendMessage({
                         content: {
                             parts: [{
                                 functionResponse: {
                                     name: 'savePatientDetails',
                                     response: { result: { success: true } }
                                 }
                             }]
                         }
                    });
                    
                    setMessages(prev => [...prev, { role: 'model', text: toolResponse.text || `I've saved your details for ${args.location}. A staff member will contact you soon.` }]);
                }
            }
        } else {
             setMessages(prev => [...prev, { role: 'model', text: response.text || "I didn't catch that." }]);
        }
    } catch (err) {
        console.error(err);
        setMessages(prev => [...prev, { role: 'model', text: "Sorry, I encountered an error. Please try again." }]);
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[600px] w-full max-w-2xl mx-auto my-8 bg-zinc-900 rounded-2xl shadow-2xl border border-white/10 overflow-hidden">
        <div className="bg-black p-4 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center text-white font-serif tracking-wide text-lg">
                <Bot className="w-5 h-5 mr-3 text-teal-400" />
                Maya Assistant
            </div>
            <div className="text-xs text-slate-400">MAYA AI</div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-zinc-900">
            {messages.map((m, idx) => (
                <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed shadow-sm ${
                        m.role === 'user' 
                        ? 'bg-teal-600 text-white rounded-br-none' 
                        : 'bg-white/10 text-slate-100 border border-white/5 rounded-bl-none'
                    }`}>
                        {m.text}
                    </div>
                </div>
            ))}
            {loading && (
                <div className="flex justify-start">
                    <div className="bg-white/10 p-3 rounded-2xl rounded-bl-none border border-white/5">
                        <Loader2 className="w-5 h-5 animate-spin text-teal-400" />
                    </div>
                </div>
            )}
            <div ref={messagesEndRef} />
        </div>

        <div className="p-4 bg-black border-t border-white/10">
            <div className="flex items-center gap-3 relative">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    placeholder="Type your message..."
                    className="flex-1 p-3 pl-4 pr-12 bg-white/5 text-white border border-white/10 rounded-full focus:outline-none focus:ring-1 focus:ring-teal-500/50 focus:border-teal-500/50 placeholder:text-slate-500 transition-all"
                    disabled={loading}
                />
                <button 
                    onClick={handleSend}
                    disabled={loading || !input.trim()}
                    className="absolute right-2 p-2 bg-teal-500 text-black rounded-full hover:bg-teal-400 disabled:opacity-50 disabled:bg-slate-700 transition-colors"
                >
                    <Send className="w-4 h-4" />
                </button>
            </div>
        </div>
    </div>
  );
}

