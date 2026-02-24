import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Send, Loader2 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { getVoiceScript, getClinicDisplayName } from '../config/voiceScripts';
import { createInquiry } from '../services/inquiryService';
import { generateId } from '../utils/helpers';

/**
 * Chat Bot - Data Collection Only (No Scheduling)
 * Text-based patient information collection
 *
 * @param {Object} props
 * @param {string} props.locationId - Location UUID
 * @param {string} props.clinicName - Clinic/org name
 * @param {string} props.locationName - Location name
 * @param {boolean} props.testMode - Mark collected data as test data
 * @param {Function} props.onInquiryCollected - Optional callback when inquiry is saved
 */
export default function ChatBot({ locationId, clinicName = 'Dental Clinic', locationName = '', testMode = false, onInquiryCollected }) {
    const { theme } = useTheme();
    const { user } = useAuth();

    const displayName = getClinicDisplayName(clinicName, locationName);
    const voiceScript = getVoiceScript(locationId, clinicName, locationName);

    // State
    const [messages, setMessages] = useState([{
        id: generateId(),
        role: 'model',
        content: `Hi! I'm Maya from ${displayName}. I can speak in English, Hindi, Tamil, Telugu, and other Indian languages. I'd love to help collect your information so our team can call you back within 24 hours. What's your full name?`,
        timestamp: new Date()
    }]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [sessionStartTime] = useState(new Date());

    // Refs
    const messagesEndRef = useRef(null);
    const chatRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const getChatSystemInstruction = () => {
        return `You are MAYA, the chat assistant for ${displayName}.

YOUR FIRST PRIORITY — LANGUAGE:
If the user writes in Hindi, Tamil, Telugu, or any Indian language, respond in that language.
Default to English unless the user switches.

YOUR ROLE: Collect patient information for callback via text chat. You DO NOT book appointments.

YOUR GOAL:
Collect complete patient information so the ${displayName} team can call them back.

DATA TO COLLECT (in order):
1. **Full Name** — Ask: "What's your full name?"
2. **Phone Number** — Ask: "What's the best phone number to reach you?"
3. **Email Address** — Ask: "What's your email address?"
4. **Insurance Provider** — Ask: "Who is your dental insurance provider? (Or type 'none' if you don't have insurance)"
5. **Reason for Visit** — Ask: "What can we help you with today?"

CONVERSATION STYLE:
- Be warm, professional, and friendly
- Ask ONE question at a time
- Keep responses concise
- Acknowledge each answer
- If they ask about scheduling: "Our team will call you back within 24 hours to find the perfect time"

AFTER COLLECTING ALL DATA:
Use the savePatientInquiry tool with all collected information.

CLOSING:
"Thank you! Our team at ${displayName} will call you back within 24 hours. Is there anything else?"`;
    };

    const handleToolCall = async (call) => {
        if (call.name === 'savePatientInquiry') {
            try {
                const args = call.args;
                const inquiryData = {
                    firstName: args.firstName,
                    lastName: args.lastName,
                    email: args.email,
                    phoneNumber: args.phoneNumber,
                    insuranceProvider: args.insuranceProvider || 'Not provided',
                    reasonForVisit: args.reasonForVisit,
                    callSource: testMode ? 'portal_chat_test' : 'portal_chat',
                    callDuration: Math.floor((new Date() - sessionStartTime) / 1000),
                    transcript: messages.map(m => ({
                        role: m.role === 'model' ? 'maya' : 'user',
                        text: m.content,
                        timestamp: m.timestamp.toISOString()
                    })),
                };

                const inquiryId = await createInquiry(inquiryData, locationId, user?.orgId);

                setMessages(prev => [...prev, {
                    id: generateId(),
                    role: 'model',
                    content: 'Your information has been saved! Our team will call you back within 24 hours.',
                    timestamp: new Date()
                }]);

                if (onInquiryCollected) {
                    onInquiryCollected({ id: inquiryId, ...inquiryData });
                }

                return { success: true, message: 'Patient information saved successfully' };
            } catch (error) {
                console.error('Error saving chat inquiry:', error);
                setMessages(prev => [...prev, {
                    id: generateId(),
                    role: 'model',
                    content: 'Sorry, there was an error saving your information. Please try again or call us directly.',
                    timestamp: new Date()
                }]);
                return { success: false, error: error.message };
            }
        }
        return { success: false, error: 'Unknown tool' };
    };

    const sendMessage = async () => {
        if (!input.trim() || isLoading) return;

        const userMessage = input.trim();
        setInput('');

        const newUserMessage = {
            id: generateId(),
            role: 'user',
            content: userMessage,
            timestamp: new Date()
        };

        setMessages(prev => [...prev, newUserMessage]);
        setIsLoading(true);

        try {
            const client = new GoogleGenAI({
                apiKey: import.meta.env.VITE_GEMINI_API_KEY
            });

            const history = messages.map(msg => ({
                role: msg.role,
                parts: [{ text: msg.content }]
            }));

            const chat = client.models.generateContent({
                model: 'gemini-2.0-flash',
                systemInstruction: getChatSystemInstruction(),
                tools: voiceScript.tools,
                history: history,
                contents: [{ role: 'user', parts: [{ text: userMessage }] }]
            });

            const result = await chat;
            const response = result.response;

            if (response.candidates?.[0]?.content?.parts) {
                for (const part of response.candidates[0].content.parts) {
                    if (part.functionCall) {
                        await handleToolCall({
                            name: part.functionCall.name,
                            args: part.functionCall.args
                        });
                        continue;
                    }
                    if (part.text) {
                        setMessages(prev => [...prev, {
                            id: generateId(),
                            role: 'model',
                            content: part.text,
                            timestamp: new Date()
                        }]);
                    }
                }
            }
        } catch (error) {
            console.error('Chat error:', error);
            setMessages(prev => [...prev, {
                id: generateId(),
                role: 'model',
                content: `Sorry, I encountered an error. Please try again or call ${displayName} directly.`,
                timestamp: new Date()
            }]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    return (
        <div className="max-w-2xl mx-auto p-6">
            <div className="text-center mb-6">
                <h2 className="text-3xl font-bold mb-2" style={{ color: theme.textPrimary }}>
                    {displayName} - Chat Assistant
                </h2>
                <p style={{ color: theme.textPrimaryMuted }}>
                    Quick Information Collection {testMode && '(Test Mode)'}
                </p>
            </div>

            <div
                className="rounded-2xl overflow-hidden flex flex-col"
                style={{
                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                }}
            >
                <div
                    ref={chatRef}
                    className="flex-1 p-6 overflow-y-auto space-y-4"
                    style={{ height: '500px' }}
                >
                    {messages.map(message => (
                        <div
                            key={message.id}
                            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                            <div
                                className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                                    message.role === 'user' ? 'rounded-br-sm' : 'rounded-bl-sm'
                                }`}
                                style={{
                                    background: message.role === 'user'
                                        ? theme.accentPrimary
                                        : theme.name === 'dark'
                                        ? 'rgba(255, 255, 255, 0.1)'
                                        : 'rgba(0, 0, 0, 0.05)',
                                    color: message.role === 'user' ? 'white' : theme.textPrimary
                                }}
                            >
                                <p className="whitespace-pre-wrap">{message.content}</p>
                                <p
                                    className="text-xs mt-1 opacity-70"
                                    style={{
                                        color: message.role === 'user' ? 'white' : theme.textPrimaryMuted
                                    }}
                                >
                                    {message.timestamp.toLocaleTimeString()}
                                </p>
                            </div>
                        </div>
                    ))}

                    {isLoading && (
                        <div className="flex justify-start">
                            <div
                                className="rounded-2xl px-4 py-3 flex items-center gap-2"
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)'
                                }}
                            >
                                <Loader2 className="animate-spin" size={16} style={{ color: theme.accentPrimary }} />
                                <span style={{ color: theme.textPrimaryMuted }}>Maya is typing...</span>
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>

                <div
                    className="p-4 border-t"
                    style={{
                        borderColor: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'
                    }}
                >
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyPress={handleKeyPress}
                            placeholder="Type your message..."
                            disabled={isLoading}
                            className="flex-1 px-4 py-3 rounded-xl border focus:outline-none focus:ring-2 transition-all duration-200"
                            style={{
                                background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                                color: theme.textPrimary
                            }}
                        />
                        <button
                            onClick={sendMessage}
                            disabled={!input.trim() || isLoading}
                            className="px-6 py-3 rounded-xl font-medium transition-all duration-300 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                            style={{ background: theme.accentPrimary, color: 'white' }}
                        >
                            {isLoading ? (
                                <Loader2 className="animate-spin" size={20} />
                            ) : (
                                <Send size={20} />
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
