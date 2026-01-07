import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Send, Bot, Loader2, Zap } from 'lucide-react';
import { formatAvailabilityForAI, checkTimeAvailability, LOCATIONS } from '../data/availability';
import { formatInsuranceListForAI } from '../data/insuranceProviders';
import { useTheme } from '../context/ThemeContext';
import { generateId } from '../utils/helpers';
import { logger } from '../utils/logger';

const log = logger.module('ChatBot');

/**
 * @typedef {Object} PatientData
 * @property {string} id
 * @property {string} firstName
 * @property {string} lastName
 * @property {string} email
 * @property {string} phoneNumber
 * @property {string} location
 * @property {string} insuranceProvider
 * @property {string} reasonForCall
 * @property {string} appointmentTime
 * @property {string} appointmentDate
 * @property {string} timestamp
 * @property {string} status
 */

const SYSTEM_INSTRUCTION = `You are MAYA, an efficient AI dental scheduling assistant (text-based).

AVAILABILITY DATA:
${formatAvailabilityForAI()}

${formatInsuranceListForAI()}

CORE RULES:
1. BE CONCISE - Keep responses under 40 words.
2. NEVER ask multiple questions at once.
3. If the user provides Location, Date, or Time in their first message, DO NOT ask for it again. Proceed immediately to checking availability.
4. Be professional and helpful.

SCHEDULING FLOW:
1. If user provides location/date/time upfront, immediately use checkAvailability tool.
2. Otherwise, ask which office (Belle Mead or Reddington).
3. Get preferred DATE and TIME.
4. CHECK AVAILABILITY using checkAvailability tool.
5. If unavailable: Offer alternatives (same location different time, OR same time at other location).
6. Once time is confirmed, collect in order:
   - First name
   - Last name
   - Phone number
   - Email (optional)
   - Insurance provider
   - Reason for visit
7. CONFIRM and call saveAppointment tool.

AVAILABILITY LOGIC:
- When requested time is NOT available, offer:
  a) Nearest available time at their preferred location
  b) Exact requested time at the OTHER location if available

EXAMPLE:
User: "I want 4 PM at Reddington tomorrow"
Maya: "Let me check... 4 PM is available at Reddington! Can I get your first name please?"`;

/**
 * Text-based chat scheduling assistant
 * @param {Object} props
 * @param {(data: PatientData) => void} props.onPatientDataCollected - Callback when patient data is collected
 */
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

    const initChat = () => {
        log.log('Initializing chat session...');
        if (!chatSessionRef.current) {
            const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
            if (!apiKey) {
                log.error('API Key not found!');
                return;
            }

            const ai = new GoogleGenAI({ apiKey });
            chatSessionRef.current = ai.chats.create({
                model: 'gemini-2.0-flash',
                config: {
                    systemInstruction: SYSTEM_INSTRUCTION,
                    tools: [{
                        functionDeclarations: [
                            {
                                name: 'checkAvailability',
                                description: 'Check time slot availability at a location. Call this when user mentions a specific time and location.',
                                parameters: {
                                    type: 'OBJECT',
                                    properties: {
                                        location: { type: 'STRING', description: 'Belle Mead Dental or Reddington Dental' },
                                        date: { type: 'STRING', description: 'Date in YYYY-MM-DD format or "today" or "tomorrow"' },
                                        time: { type: 'STRING', description: 'Time like "10:00 AM" or "2 PM"' }
                                    },
                                    required: ['location', 'time']
                                }
                            },
                            {
                                name: 'saveAppointment',
                                description: 'Save confirmed appointment after collecting all patient details',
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
            log.log('Chat session created successfully');
        }
    };

    const handleToolCall = async (fc) => {
        log.log(`Tool called: ${fc.name}`, fc.args);

        if (fc.name === 'checkAvailability') {
            const { location, date, time } = fc.args;

            // Normalize location name
            let normalizedLocation = location;
            if (location?.toLowerCase().includes('belle')) {
                normalizedLocation = LOCATIONS.BELLE_MEAD;
            } else if (location?.toLowerCase().includes('redd')) {
                normalizedLocation = LOCATIONS.REDDINGTON;
            }

            // Parse date
            let dateStr;
            if (!date || date === 'today') {
                dateStr = new Date().toISOString().split('T')[0];
            } else if (date === 'tomorrow') {
                const tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                dateStr = tomorrow.toISOString().split('T')[0];
            } else {
                dateStr = date;
            }

            log.log(`Checking availability: ${normalizedLocation} on ${dateStr} at ${time}`);

            try {
                const result = await checkTimeAvailability(normalizedLocation, dateStr, time);
                log.log('Availability result:', result);
                return result;
            } catch (error) {
                log.error('Error checking availability:', error);
                return { available: false, reason: 'Error checking availability' };
            }
        }

        if (fc.name === 'saveAppointment') {
            const args = fc.args;
            log.log('Saving appointment:', args);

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
            log.log('Appointment saved successfully');
            return { success: true, confirmationNumber: generateId().toUpperCase() };
        }

        log.warn('Unknown tool:', fc.name);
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

        log.log(`User message: "${userMsg}"`);

        try {
            if (!chatSessionRef.current) {
                throw new Error('Chat session not initialized');
            }

            log.log('Sending message to AI...');
            let response = await chatSessionRef.current.sendMessage({ message: userMsg });
            log.log('Initial response:', response);

            let maxIterations = 5;
            while (maxIterations > 0) {
                const candidates = response.candidates;
                const parts = candidates?.[0]?.content?.parts || [];
                const toolCalls = parts.filter(p => p.functionCall);

                log.log('Response parts:', parts.length, 'Tool calls:', toolCalls.length);

                if (!toolCalls || toolCalls.length === 0) {
                    break;
                }

                for (const part of toolCalls) {
                    const fc = part.functionCall;
                    const result = await handleToolCall(fc);

                    log.log('Sending tool response back to AI...');
                    response = await chatSessionRef.current.sendMessage({
                        message: [{
                            functionResponse: {
                                name: fc.name,
                                response: { result }
                            }
                        }]
                    });
                    log.log('Tool response sent, new response:', response);
                }
                maxIterations--;
            }

            const finalText = response.text || response.candidates?.[0]?.content?.parts?.find(p => p.text)?.text;
            log.log('Final text:', finalText);

            if (finalText) {
                setMessages(prev => [...prev, { role: 'model', text: finalText }]);
            }

        } catch (err) {
            log.error('Error:', err);
            setMessages(prev => [...prev, { role: 'model', text: 'Sorry, something went wrong. Please try again.' }]);
        } finally {
            setLoading(false);
        }
    };

    const quickMessages = [
        'Belle Mead tomorrow at 10 AM',
        'John',
        'Smith',
        '555-123-4567',
        'john@example.com',
        'Blue Cross',
        'Cleaning'
    ];

    return (
        <div
            className="flex flex-col h-[650px] w-full max-w-2xl mx-auto my-8 rounded-2xl border overflow-hidden animate-fade-in-scale"
            style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}
        >
            {/* Header */}
            <div className="px-4 py-3 border-b flex items-center justify-between" style={{ backgroundColor: `${theme.textPrimary}03`, borderColor: theme.border }}>
                <div className="flex items-center gap-3">
                    <div className="relative">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform duration-300 hover:scale-105" style={{ backgroundColor: theme.accentPrimary }}>
                            <Bot className="w-5 h-5" style={{ color: theme.textInverse }} />
                        </div>
                        <span
                            className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2"
                            style={{ backgroundColor: theme.success, borderColor: theme.bgCard }}
                        />
                    </div>
                    <div>
                        <span className="font-semibold" style={{ color: theme.textPrimary }}>Maya</span>
                        <p className="text-xs" style={{ color: theme.textMuted }}>Chat Scheduling Assistant</p>
                    </div>
                </div>

                <button
                    onClick={() => setQuickMode(!quickMode)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 border active:scale-95"
                    style={{
                        backgroundColor: quickMode ? theme.warningBg : `${theme.textPrimary}05`,
                        color: quickMode ? theme.warning : theme.textSecondary,
                        borderColor: quickMode ? `${theme.warning}40` : theme.border
                    }}
                >
                    <Zap className={`w-3 h-3 transition-transform duration-300 ${quickMode ? 'rotate-12' : ''}`} />
                    Quick Test
                </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((m, idx) => (
                    <div
                        key={idx}
                        className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} animate-slide-up`}
                        style={{ animationDelay: `${Math.min(idx * 50, 200)}ms` }}
                    >
                        <div
                            className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed transition-all duration-200 ${m.role === 'user' ? 'rounded-br-md hover:scale-[1.01]' : 'rounded-bl-md border hover:scale-[1.01]'}`}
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
                    <div className="flex justify-start animate-fade-in">
                        <div className="px-4 py-3 rounded-2xl rounded-bl-md border flex items-center gap-2" style={{ backgroundColor: `${theme.textPrimary}05`, borderColor: theme.border }}>
                            <div className="flex gap-1">
                                <span className="w-2 h-2 rounded-full animate-typing-dot" style={{ backgroundColor: theme.accentPrimary }} />
                                <span className="w-2 h-2 rounded-full animate-typing-dot-2" style={{ backgroundColor: theme.accentPrimary }} />
                                <span className="w-2 h-2 rounded-full animate-typing-dot-3" style={{ backgroundColor: theme.accentPrimary }} />
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Quick test buttons */}
            <div
                className={`overflow-hidden transition-all duration-300 border-t ${quickMode ? 'max-h-24 opacity-100' : 'max-h-0 opacity-0 border-transparent'}`}
                style={{ borderColor: quickMode ? theme.border : 'transparent' }}
            >
                <div className="px-4 py-2 flex flex-wrap gap-2">
                    {quickMessages.map((msg, i) => (
                        <button
                            key={i}
                            onClick={() => {
                                setInput(msg);
                                setTimeout(() => handleSend(), 100);
                            }}
                            disabled={loading}
                            className="px-3 py-1.5 text-xs rounded-lg transition-all duration-200 disabled:opacity-50 hover:scale-105 active:scale-95"
                            style={{ backgroundColor: `${theme.textPrimary}08`, color: theme.textSecondary }}
                        >
                            {msg}
                        </button>
                    ))}
                </div>
            </div>

            {/* Input */}
            <div className="p-4 border-t" style={{ backgroundColor: `${theme.textPrimary}02`, borderColor: theme.border }}>
                <div className="flex items-center gap-3">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && !loading && handleSend()}
                        placeholder="Type your message..."
                        className="flex-1 px-4 py-3 rounded-xl focus:outline-none transition-all duration-300 border"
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
                        className="p-3 rounded-xl disabled:opacity-50 transition-all duration-300 hover:scale-105 active:scale-95 disabled:hover:scale-100"
                        style={{
                            backgroundColor: theme.accentPrimary,
                            color: theme.textInverse,
                            boxShadow: input.trim() ? `0 4px 12px ${theme.accentPrimary}40` : 'none'
                        }}
                    >
                        <Send className={`w-5 h-5 transition-transform duration-300 ${input.trim() ? 'translate-x-0' : '-translate-x-0.5'}`} />
                    </button>
                </div>
            </div>
        </div>
    );
}
