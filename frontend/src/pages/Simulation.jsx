import { useState, useRef, useEffect } from 'react';
import { Send, Mic, RefreshCw, Bot, User, Volume2 } from 'lucide-react';
import { chatWithAgent, resetAgent, API_URL } from '../services/api';

export default function Simulation() {
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(false);
    const scrollRef = useRef(null);

    useEffect(() => {
        handleReset();
    }, []);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const base64ToBlob = (base64, mimeType) => {
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        return new Blob([byteArray], { type: mimeType });
    };

    // Browser-based TTS fallback using Web Speech API
    const speakWithBrowser = (text) => {
        if ('speechSynthesis' in window) {
            console.log(" [TTS] Using browser speech synthesis fallback");
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 1.0;
            utterance.pitch = 1.0;
            utterance.volume = 1.0;
            // Try to use a natural-sounding voice
            const voices = window.speechSynthesis.getVoices();
            const preferredVoice = voices.find(v => v.name.includes('Samantha') || v.name.includes('Google') || v.lang.startsWith('en'));
            if (preferredVoice) {
                utterance.voice = preferredVoice;
            }
            window.speechSynthesis.speak(utterance);
            console.log(" [TTS] Browser speech started");
        } else {
            console.warn(" [TTS] Browser does not support speech synthesis");
        }
    };

    // WebSocket reference for persistent connection
    const wsRef = useRef(null);
    const audioContextRef = useRef(null);
    const audioQueueRef = useRef([]);
    const isPlayingRef = useRef(false);

    // Initialize WebSocket connection for Gemini Live
    useEffect(() => {
        const wsUrl = API_URL.replace('http', 'ws') + '/ws/tts';
        console.log(" [Live] Connecting to WebSocket:", wsUrl);

        const ws = new WebSocket(wsUrl);

        ws.onopen = () => {
            console.log(" [Live] WebSocket connected");
        };

        ws.onmessage = async (event) => {
            const message = JSON.parse(event.data);

            if (message.type === 'audio_chunk') {
                console.log(" [Live] Received audio chunk");
                // Decode base64 to PCM and queue for playback
                const pcmData = base64ToPcm(message.data);
                audioQueueRef.current.push(pcmData);

                // Start playback if not already playing
                if (!isPlayingRef.current) {
                    playAudioQueue();
                }
            } else if (message.type === 'audio_end') {
                console.log(" [Live] Audio stream complete");
            } else if (message.type === 'error') {
                console.error(" [Live] Error:", message.message);
                // Fallback to browser TTS
            }
        };

        ws.onerror = (error) => {
            console.error(" [Live] WebSocket error:", error);
        };

        ws.onclose = () => {
            console.log(" [Live] WebSocket closed");
        };

        wsRef.current = ws;

        // Initialize Audio Context
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({
            sampleRate: 24000
        });

        return () => {
            if (ws.readyState === WebSocket.OPEN) {
                ws.close();
            }
        };
    }, []);

    // Convert base64 to PCM Float32Array
    const base64ToPcm = (base64) => {
        const binaryString = atob(base64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }
        // Convert from 16-bit PCM to Float32
        const int16 = new Int16Array(bytes.buffer);
        const float32 = new Float32Array(int16.length);
        for (let i = 0; i < int16.length; i++) {
            float32[i] = int16[i] / 32768.0;
        }
        return float32;
    };

    // Play queued audio chunks
    const playAudioQueue = async () => {
        if (audioQueueRef.current.length === 0) {
            isPlayingRef.current = false;
            return;
        }

        isPlayingRef.current = true;
        const ctx = audioContextRef.current;

        // Resume context if suspended (browser autoplay policy)
        if (ctx.state === 'suspended') {
            await ctx.resume();
        }

        while (audioQueueRef.current.length > 0) {
            const pcmData = audioQueueRef.current.shift();
            const buffer = ctx.createBuffer(1, pcmData.length, 24000);
            buffer.getChannelData(0).set(pcmData);

            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            source.start();

            // Wait for this chunk to finish
            await new Promise(resolve => {
                source.onended = resolve;
            });
        }

        isPlayingRef.current = false;
    };

    const handlePlayTTS = async (text) => {
        console.log(" [TTS] Playback requested for:", text);

        // Clear any existing queue
        audioQueueRef.current = [];

        // Try WebSocket first
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            console.log(" [Live] Sending text to Gemini Live...");
            wsRef.current.send(JSON.stringify({ text }));
        } else {
            console.warn(" [Live] WebSocket not connected, using browser fallback");
            speakWithBrowser(text);
        }
    };


    const handleReset = async () => {
        setMessages([{ role: 'assistant', content: 'Agent initializing...' }]);
        await resetAgent();
        const greeting = 'Connection Established. How can I help you today?';
        setMessages([{ role: 'assistant', content: greeting }]);

        // Play TTS for greeting
        handlePlayTTS(greeting);
    };

    const sendMessage = async (textOverride) => {
        const userMsg = textOverride || input;
        if (!userMsg.trim()) return;

        setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
        setInput('');
        setLoading(true);

        try {
            const data = await chatWithAgent(userMsg);
            setMessages(prev => [...prev, { role: 'assistant', content: data.response }]);

            // Auto-play TTS
            console.log(" [TTS] Auto-playing response...");
            handlePlayTTS(data.response);

        } catch (error) {
            console.error("Chat error:", error);
            setMessages(prev => [...prev, { role: 'assistant', content: "Error communicating with agent." }]);
        } finally {
            setLoading(false);
        }
    };

    const startListening = () => {
        if (!('webkitSpeechRecognition' in window)) {
            alert("Browser does not support Speech Recognition");
            return;
        }
        const recognition = new window.webkitSpeechRecognition();
        recognition.continuous = false;
        recognition.lang = 'en-US';
        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            setInput(transcript);
            sendMessage(transcript);
        };
        recognition.start();
    };

    return (
        <div className="glass-panel h-full flex flex-col overflow-hidden animate-fade-in">
            {/* Header */}
            <div className="p-6 border-b border-gray-200 dark:border-white/10 flex justify-between items-center bg-gray-50 dark:bg-white/5 transition-colors">
                <div className="flex items-center gap-3">
                    <div className="relative">
                        <span className="absolute -top-1 -right-1 w-3 h-3 bg-accent-success rounded-full animate-pulse"></span>
                        <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center shadow-lg shadow-primary/20">
                            <Bot className="text-white w-6 h-6" />
                        </div>
                    </div>
                    <div>
                        <h3 className="font-semibold text-lg leading-tight text-gray-900 dark:text-white">Live Call Simulation</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Voice Enabled • AI Active</p>
                    </div>
                </div>
                <button
                    onClick={handleReset}
                    className="p-2 hover:bg-gray-200 dark:hover:bg-white/10 rounded-full transition-colors text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                    title="Reset Simulation"
                >
                    <RefreshCw size={20} />
                </button>
            </div>

            {/* Chat Area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6" ref={scrollRef}>
                {messages.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in-up`}>
                        <div className={`flex gap-3 max-w-[80%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                            <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${msg.role === 'user' ? 'bg-indigo-500/20 text-indigo-500' : 'bg-primary/20 text-primary'
                                }`}>
                                {msg.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                            </div>

                            <div className={`p-4 rounded-2xl shadow-sm relative group ${msg.role === 'user'
                                ? 'bg-primary text-white rounded-tr-sm'
                                : 'bg-white dark:bg-dark-surface border border-gray-100 dark:border-white/5 text-gray-800 dark:text-gray-200 rounded-tl-sm'
                                }`}>
                                {msg.content}
                                {msg.role === 'assistant' && (
                                    <button
                                        onClick={() => handlePlayTTS(msg.content)}
                                        className="absolute -right-10 top-2 p-2 text-gray-400 hover:text-primary transition-colors opacity-0 group-hover:opacity-100"
                                        title="Play Audio"
                                    >
                                        <Volume2 size={16} />
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
                {loading && (
                    <div className="flex justify-start animate-fade-in">
                        <div className="flex gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary">
                                <Bot size={16} />
                            </div>
                            <div className="bg-white dark:bg-dark-surface border border-gray-100 dark:border-white/5 px-4 py-3 rounded-2xl rounded-tl-sm flex gap-1 items-center">
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></span>
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-75"></span>
                                <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-150"></span>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Quick Replies */}
            <div className="px-6 py-2 overflow-x-auto flex gap-2 no-scrollbar bg-white/50 dark:bg-dark-card/50 backdrop-blur-md">
                {['I have a toothache', 'Schedule Checkup', 'New Patient Info', 'Emergency', 'Office Hours'].map((reply) => (
                    <button
                        key={reply}
                        onClick={() => sendMessage(reply)}
                        className="whitespace-nowrap px-4 py-2 rounded-full border border-primary/30 text-primary text-sm font-medium hover:bg-primary hover:text-white transition-all hover:scale-105 active:scale-95"
                    >
                        {reply}
                    </button>
                ))}
            </div>

            {/* Input Area */}
            <div className="p-6 border-t border-gray-200 dark:border-white/10 bg-white/50 dark:bg-dark-card/50 backdrop-blur-md transition-colors">
                <div className="flex gap-4 items-center">
                    <button
                        onClick={startListening}
                        className="p-3 rounded-full bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-gray-600 dark:text-white transition-all hover:scale-105 active:scale-95 group relative"
                        title="Click to Speak"
                    >
                        <div className="absolute inset-0 rounded-full bg-primary/20 scale-0 group-hover:scale-100 transition-transform duration-300"></div>
                        <Mic size={22} className="relative z-10" />
                    </button>

                    <div className="flex-1 relative">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                            placeholder="Type your message..."
                            className="input-field pr-12"
                        />
                        <button
                            onClick={() => sendMessage()}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-primary/20 text-primary hover:bg-primary hover:text-white rounded-lg transition-colors"
                        >
                            <Send size={18} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
