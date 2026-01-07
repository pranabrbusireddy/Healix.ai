import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Send, Bot, Loader2, Calendar, Zap } from 'lucide-react';
import { formatAvailabilityForAI, checkTimeAvailability, LOCATIONS } from '../data/availability';
import { formatInsuranceListForAI } from '../data/insuranceProviders';
import { useTheme } from '../context/ThemeContext';

const SYSTEM_INSTRUCTION = `You are MAYA, an efficient AI dental scheduling assistant (text-based).

AVAILABILITY DATA:
${formatAvailabilityForAI()}

${formatInsuranceListForAI()}

CORE RULES:
1. BE CONCISE - Keep responses under 40 words.
2. NEVER ask multiple questions at once.
3. Be professional and helpful.
4. When user mentions insurance, match to the closest known provider from the list above.

SCHEDULING FLOW:
1. GREET: "Hello! I'm Maya, your scheduling assistant. Which office would you prefer - Belle Mead or Reddington?"
2. Get preferred DATE and TIME
3. CHECK AVAILABILITY using checkAvailability tool
4. If unavailable: Offer alternatives (same location different time, OR same time at other location)
5. Collect: First name, Last name, Phone, Email (optional), Insurance, Reason
6. CONFIRM and call saveAppointment tool

AVAILABILITY LOGIC:
- When requested time is NOT available, offer:
  a) Nearest available time at their preferred location
  b) Exact requested time at the OTHER location if available

EXAMPLE:
User: "I want 4 PM at Reddington tomorrow"
Maya: "4 PM isn't available at Reddington, but I have 4 PM at Belle Mead, or 4:30 PM at Reddington. Which works better?"`;

export default function ChatBot({ onPatientDataCollected }) {
    const { theme } = useTheme();
    const [messages, setMessages] = useState([
        { role: 'model', text: "Hello! I'm Maya, your scheduling assistant. Which dental office would you prefer - Belle Mead or Reddington?" }
    ]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [quickMode, setQuickMode] = useState(false);
    const chatSessionRef = useRef(null);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const generateId = () => Date.now().toString(36) + Math.random().toString(36).substr(2, 9);

    const initChat = () => {
        if (!chatSessionRef.current) {
            const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
            if (!apiKey) return;

            const ai = new GoogleGenAI({ apiKey });
            chatSessionRef.current = ai.chats.create({
                model: 'gemini-2.0-flash',
                config: {
                    systemInstruction: SYSTEM_INSTRUCTION,
                    tools: [{
                        functionDeclarations: [
                            {
                                name: 'checkAvailability',
                                description: 'Check time slot availability at a location',
                                parameters: {
                                    type: 'OBJECT',
                                    properties: {
                                        location: { type: 'STRING' },
                                        date: { type: 'STRING' },
                                        time: { type: 'STRING' }
                                    },
                                    required: ['location', 'time']
                                }
                            },
                            {
                                name: 'saveAppointment',
                                description: 'Save confirmed appointment',
                                parameters: {
                                    type: 'OBJECT',
                                    properties: {
                                        location: { type: 'STRING' },
                                        appointmentDate: { type: 'STRING' },
                                        appointmentTime: { type: 'STRING' },
                                        firstName: { type: 'STRING' },
                                        lastName: { type: 'STRING' },
                                        email: { type: 'STRING' },
                                        phoneNumber: { type: 'STRING' },
                                        insuranceProvider: { type: 'STRING' },
                                        reasonForVisit: { type: 'STRING' }
                                    },
                                    required: ['location', 'appointmentTime', 'firstName', 'lastName', 'phoneNumber']
                                }
                            }
                        ]
                    }]
                }
            });
        }
    };

    const handleToolCall = async (fc) => {
        if (fc.name === 'checkAvailability') {
            const { location, date, time } = fc.args;
            const dateStr = date === 'today' || !date ? new Date().toISOString().split('T')[0] : date;
            try {
                return await checkTimeAvailability(location, dateStr, time);
            } catch (error) {
                console.error("Error in checkAvailability:", error);
                return { available: false, reason: "Error checking availability" };
            }
        }

        if (fc.name === 'saveAppointment') {
            const args = fc.args;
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
            onPatientDataCollected(newPatient);
            return { success: true, confirmationNumber: generateId().toUpperCase() };
        }

        return { error: 'Unknown tool' };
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

            let response = await chatSessionRef.current.sendMessage({ message: userMsg });

            let maxIterations = 5;
            while (maxIterations > 0) {
                const candidates = response.candidates;
                const toolCalls = candidates?.[0]?.content?.parts?.filter(p => p.functionCall);

                if (!toolCalls || toolCalls.length === 0) {
                    break;
                }

                for (const part of toolCalls) {
                    const fc = part.functionCall;
                    const result = await handleToolCall(fc);

                    response = await chatSessionRef.current.sendMessage({
                        content: {
                            parts: [{
                                functionResponse: {
                                    name: fc.name,
                                    response: { result }
                                }
                            }]
                        }
                    });
                }
                maxIterations--;
            }

            const finalText = response.text || response.candidates?.[0]?.content?.parts?.find(p => p.text)?.text;
            if (finalText) {
                setMessages(prev => [...prev, { role: 'model', text: finalText }]);
            }

        } catch (err) {
            console.error(err);
            setMessages(prev => [...prev, { role: 'model', text: "Sorry, something went wrong. Please try again." }]);
        } finally {
            setLoading(false);
        }
    };

    const quickMessages = [
        "Belle Mead",
        "Today at 2pm",
        "John",
        "Smith",
        "555-123-4567",
        "Blue Cross",
        "Cleaning"
    ];

    return (
        <div
            className="flex flex-col h-[650px] w-full max-w-2xl mx-auto my-8 rounded-2xl border overflow-hidden"
            style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}
        >
            {/* Header */}
            <div className="px-4 py-3 border-b flex items-center justify-between" style={{ backgroundColor: `${theme.textPrimary}03`, borderColor: theme.border }}>
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: theme.accentPrimary }}>
                        <Bot className="w-4 h-4" style={{ color: theme.textInverse }} />
                    </div>
                    <div>
                        <span className="font-semibold" style={{ color: theme.textPrimary }}>Maya</span>
                        <span className="text-xs ml-2" style={{ color: theme.textMuted }}>Chat Scheduling</span>
                    </div>
                </div>

                <button
                    onClick={() => setQuickMode(!quickMode)}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all border"
                    style={{
                        backgroundColor: quickMode ? theme.warningBg : `${theme.textPrimary}05`,
                        color: quickMode ? theme.warning : theme.textSecondary,
                        borderColor: quickMode ? `${theme.warning}40` : theme.border
                    }}
                >
                    <Zap className="w-3 h-3" />
                    Quick Test
                </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((m, idx) => (
                    <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div
                            className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${m.role === 'user' ? 'rounded-br-md' : 'rounded-bl-md border'}`}
                            style={{
                                backgroundColor: m.role === 'user' ? theme.accentPrimary : `${theme.textPrimary}05`,
                                color: m.role === 'user' ? theme.textInverse : theme.textPrimary,
                                borderColor: m.role === 'user' ? 'transparent' : theme.border
                            }}
                        >
                            {m.text}
                        </div>
                    </div>
                ))}

                {loading && (
                    <div className="flex justify-start">
                        <div className="px-4 py-3 rounded-2xl rounded-bl-md border" style={{ backgroundColor: `${theme.textPrimary}05`, borderColor: theme.border }}>
                            <Loader2 className="w-5 h-5 animate-spin" style={{ color: theme.accentPrimary }} />
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Quick test buttons */}
            {quickMode && (
                <div className="px-4 py-2 border-t flex flex-wrap gap-2" style={{ borderColor: theme.border }}>
                    {quickMessages.map((msg, i) => (
                        <button
                            key={i}
                            onClick={() => {
                                setInput(msg);
                                setTimeout(() => handleSend(), 100);
                            }}
                            disabled={loading}
                            className="px-3 py-1 text-xs rounded-full transition-all disabled:opacity-50"
                            style={{ backgroundColor: `${theme.textPrimary}05`, color: theme.textSecondary }}
                        >
                            {msg}
                        </button>
                    ))}
                </div>
            )}

            {/* Input */}
            <div className="p-4 border-t" style={{ backgroundColor: `${theme.textPrimary}02`, borderColor: theme.border }}>
                <div className="flex items-center gap-3">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && !loading && handleSend()}
                        placeholder="Type your message..."
                        className="flex-1 px-4 py-3 rounded-xl focus:outline-none transition-all border"
                        style={{
                            backgroundColor: theme.bgInput,
                            borderColor: theme.border,
                            color: theme.textPrimary
                        }}
                        disabled={loading}
                    />
                    <button
                        onClick={handleSend}
                        disabled={loading || !input.trim()}
                        className="p-3 rounded-xl disabled:opacity-50 transition-all"
                        style={{ backgroundColor: theme.accentPrimary, color: theme.textInverse }}
                    >
                        <Send className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </div>
    );
}
