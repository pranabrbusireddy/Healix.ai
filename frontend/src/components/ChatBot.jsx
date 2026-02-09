import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Send, MessageSquare, Loader2 } from 'lucide-react';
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
 * @param {string} props.clinicId - Clinic identifier ('reddington' or 'belle_mead')
 * @param {boolean} props.testMode - Mark collected data as test data
 * @param {Function} props.onInquiryCollected - Optional callback when inquiry is saved
 */
export default function ChatBot({ clinicId = 'reddington', testMode = false, onInquiryCollected }) {
    const { theme } = useTheme();
    const { user } = useAuth();

    // Get clinic-specific configuration
    const voiceScript = getVoiceScript(clinicId);
    const clinicName = getClinicDisplayName(clinicId);

    // State
    const [messages, setMessages] = useState([{
        id: generateId(),
        role: 'model',
        content: `Hi! I'm Maya from ${clinicName}. I'd love to help collect your information so our team can call you back within 24 hours. What's your full name?`,
        timestamp: new Date()
    }]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [sessionStartTime] = useState(new Date());

    // Refs
    const messagesEndRef = useRef(null);
    const chatRef = useRef(null);

    // Auto-scroll to bottom
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // System instruction for chat (adapted from voice script)
    const getChatSystemInstruction = () => {
        return `You are MAYA, the chat assistant for ${clinicName}.

YOUR ROLE: Collect patient information for callback via text chat. You DO NOT book appointments.

YOUR GOAL:
Collect complete patient information so the ${clinicName} team can call them back to schedule an appointment.

DATA TO COLLECT (in order):
1. **Full Name**
   - Ask: "What's your full name?"
   - Get both first and last name

2. **Phone Number**
   - Ask: "What's the best phone number to reach you?"

3. **Email Address**
   - Ask: "What's your email address?"

4. **Insurance Provider**
   - Ask: "Who is your dental insurance provider? (Or type 'none' if you don't have insurance)"
   - Common providers: Delta Dental, Cigna, MetLife, Aetna, Blue Cross Blue Shield, UnitedHealthcare

5. **Reason for Visit**
   - Ask: "What can we help you with today?"
   - Examples: cleaning, checkup, toothache, emergency, consultation

CONVERSATION STYLE:
- Be warm, professional, and friendly
- Ask ONE question at a time
- Keep responses concise
- Acknowledge each answer
- Thank them for providing information
- If they ask about scheduling, explain: "Our team will call you back within 24 hours to find the perfect time"

AFTER COLLECTING ALL DATA:
Use the savePatientInquiry tool with all collected information.

CLOSING:
"Thank you so much for providing that information! Our team at ${clinicName} will review your information and call you back within 24 hours to schedule your appointment. Is there anything else you'd like me to note for our team?"`;
    };

    // Handle tool calls
    const handleToolCall = async (call) => {
        if (call.name === 'savePatientInquiry') {
            try {
                const args = call.args;

                // Create inquiry data
                const inquiryData = {
                    firstName: args.firstName,
                    lastName: args.lastName,
                    email: args.email,
                    phoneNumber: args.phoneNumber,
                    insuranceProvider: args.insuranceProvider || 'Not provided',
                    reasonForVisit: args.reasonForVisit,
                    callId: `chat_${Date.now()}`,
                    callSource: testMode ? 'portal_chat_test' : 'portal_chat',
                    callStartTime: sessionStartTime,
                    callEndTime: new Date(),
                    callDuration: Math.floor((new Date() - sessionStartTime) / 1000),
                    transcript: messages.map(m => ({
                        role: m.role === 'model' ? 'maya' : 'user',
                        text: m.content,
                        timestamp: m.timestamp.toISOString()
                    })),
                    isTest: testMode,
                    createdBy: user?.userId || 'anonymous'
                };

                // Save to Supabase
                const inquiryId = await createInquiry(inquiryData, clinicId);
                console.log('Chat inquiry saved with ID:', inquiryId);

                // Add success message
                setMessages(prev => [...prev, {
                    id: generateId(),
                    role: 'model',
                    content: '✅ Your information has been saved! Our team will call you back within 24 hours.',
                    timestamp: new Date()
                }]);

                // Call callback if provided
                if (onInquiryCollected) {
                    onInquiryCollected({ id: inquiryId, ...inquiryData });
                }

                return {
                    success: true,
                    message: 'Patient information saved successfully'
                };

            } catch (error) {
                console.error('Error saving chat inquiry:', error);

                setMessages(prev => [...prev, {
                    id: generateId(),
                    role: 'model',
                    content: '❌ Sorry, there was an error saving your information. Please try again or call us directly.',
                    timestamp: new Date()
                }]);

                return {
                    success: false,
                    error: error.message
                };
            }
        }

        return { success: false, error: 'Unknown tool' };
    };

    // Send message
    const sendMessage = async () => {
        if (!input.trim() || isLoading) return;

        const userMessage = input.trim();
        setInput('');

        // Add user message
        const newUserMessage = {
            id: generateId(),
            role: 'user',
            content: userMessage,
            timestamp: new Date()
        };

        setMessages(prev => [...prev, newUserMessage]);
        setIsLoading(true);

        try {
            // Create Gemini client
            const client = new GoogleGenAI({
                apiKey: import.meta.env.VITE_GEMINI_API_KEY
            });

            // Build chat history for context
            const history = messages.map(msg => ({
                role: msg.role,
                parts: [{ text: msg.content }]
            }));

            // Start chat
            const chat = client.models.generateContent({
                model: 'gemini-2.0-flash',
                systemInstruction: getChatSystemInstruction(),
                tools: voiceScript.tools,
                history: history,
                contents: [{ role: 'user', parts: [{ text: userMessage }] }]
            });

            const result = await chat;
            const response = result.response;

            // Handle tool calls
            if (response.candidates?.[0]?.content?.parts) {
                for (const part of response.candidates[0].content.parts) {
                    if (part.functionCall) {
                        const toolResult = await handleToolCall({
                            name: part.functionCall.name,
                            args: part.functionCall.args
                        });

                        // Don't add tool call message to chat, the tool handles its own messages
                        continue;
                    }

                    if (part.text) {
                        // Add AI response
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
                content: `Sorry, I encountered an error. Please try again or call us at ${clinicName}.`,
                timestamp: new Date()
            }]);
        } finally {
            setIsLoading(false);
        }
    };

    // Handle Enter key
    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    return (
        <div className="max-w-2xl mx-auto p-6">
            {/* Header */}
            <div className="text-center mb-6">
                <h2 className="text-3xl font-bold mb-2" style={{ color: theme.textPrimary }}>
                    {clinicName} - Chat Assistant
                </h2>
                <p style={{ color: theme.textPrimaryMuted }}>
                    Quick Information Collection {testMode && '(Test Mode)'}
                </p>
            </div>

            {/* Chat Container */}
            <div
                className="rounded-2xl overflow-hidden flex flex-col"
                style={{
                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                }}
            >
                {/* Messages */}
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
                                    message.role === 'user'
                                        ? 'rounded-br-sm'
                                        : 'rounded-bl-sm'
                                }`}
                                style={{
                                    background: message.role === 'user'
                                        ? theme.accent
                                        : theme.name === 'dark'
                                        ? 'rgba(255, 255, 255, 0.1)'
                                        : 'rgba(0, 0, 0, 0.05)',
                                    color: message.role === 'user' ? 'white' : theme.text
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

                    {/* Loading indicator */}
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

                {/* Input */}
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
                                color: theme.text
                            }}
                        />
                        <button
                            onClick={sendMessage}
                            disabled={!input.trim() || isLoading}
                            className="px-6 py-3 rounded-xl font-medium transition-all duration-300 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                            style={{
                                background: theme.accentPrimary,
                                color: 'white'
                            }}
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
