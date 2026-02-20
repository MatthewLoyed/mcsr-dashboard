import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Bot, User, Loader2 } from 'lucide-react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const OPENROUTER_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY;
const SITE_URL = 'http://localhost:5173';
const SITE_NAME = 'MCSR Dashboard';
const MODEL = 'openrouter/free';

const ChatInterface = ({ analyticsContext }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([
        { role: 'assistant', content: "Ask me anything about your stats." }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isOpen]);

    /**
     * Serialise the pre-computed analyticsContext into the AI prompt string.
     * All numbers come from Dashboard's useMemos — nothing is re-computed here.
     */
    const formatContext = (ctx) => {
        if (!ctx) return "No match data available.";

        const fmtMs = (ms) => {
            if (!ms || isNaN(ms)) return 'N/A';
            const m = Math.floor(ms / 60000);
            const s = Math.floor((ms % 60000) / 1000);
            return `${m}:${s.toString().padStart(2, '0')}`;
        };

        let out = `PLAYER: ${ctx.playerName} | Rank #${ctx.eloRank} | ELO ${ctx.eloRate}\n`;
        out += `RECORD (${ctx.totalMatches} matches): ${ctx.wins}W / ${ctx.losses}L / ${ctx.forfeits}F | Win rate ${ctx.winRate}%\n`;
        out += `BEST FINISH: ${fmtMs(ctx.bestTime)} | AVG FINISH: ${fmtMs(ctx.avgTime)}\n\n`;

        out += `DEATH DISTRIBUTION:\n`;
        if (ctx.deathCounts && Object.keys(ctx.deathCounts).length > 0) {
            Object.entries(ctx.deathCounts).forEach(([loc, n]) => {
                if (n > 0) out += `  ${loc}: ${n}\n`;
            });
        } else {
            out += `  No death data available.\n`;
        }

        out += `\nTIME LOSS BY PHASE (avg duration, outliers removed, sorted slowest-first):\n`;
        if (ctx.timeLossStats && ctx.timeLossStats.length > 0) {
            ctx.timeLossStats.forEach(p => {
                out += `  ${p.key}: ${fmtMs(p.avgMs)} (${p.count} matches)\n`;
            });
            if (ctx.slowestPhase) {
                out += `SLOWEST PHASE: ${ctx.slowestPhase.name} — ${fmtMs(ctx.slowestPhase.avgMs)} avg\n`;
            }
        } else {
            out += `  Not enough data.\n`;
        }

        out += `\nOVERWORLD TIME BY SEED TYPE (avg enter-nether, outliers removed):\n`;
        if (ctx.seedStats && ctx.seedStats.length > 0) {
            ctx.seedStats.forEach(s => {
                out += `  ${s.name}: ${fmtMs(s.avgMs)} (${s.count} matches)\n`;
            });
            if (ctx.worstOverworldType) {
                out += `WORST OVERWORLD TYPE: ${ctx.worstOverworldType.name} — ${fmtMs(ctx.worstOverworldType.avgMs)} avg (${ctx.worstOverworldType.count} matches)\n`;
            }
        } else {
            out += `  Not enough data (need >=2 matches per type).\n`;
        }

        out += `\nBASTION SPLIT BY TYPE (avg bastion-enter → fortress-enter, outliers removed):\n`;
        if (ctx.bastionStats && ctx.bastionStats.length > 0) {
            ctx.bastionStats.forEach(b => {
                out += `  ${b.name}: ${fmtMs(b.avgMs)} (${b.count} matches)\n`;
            });
            if (ctx.worstBastionType) {
                out += `WORST BASTION TYPE: ${ctx.worstBastionType.name} — ${fmtMs(ctx.worstBastionType.avgMs)} avg (${ctx.worstBastionType.count} matches)\n`;
            }
        } else {
            out += `  Not enough data.\n`;
        }

        return out;
    };


    const handleSend = async () => {
        if (!input.trim()) return;
        if (!OPENROUTER_API_KEY) {
            setMessages(prev => [...prev, { role: 'assistant', content: "⚠️ API Key missing. Please add VITE_OPENROUTER_API_KEY to your .env file." }]);
            return;
        }

        const userMessage = { role: 'user', content: input };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        try {
            const contextString = formatContext(analyticsContext);

            const systemPrompt = `You are an MCSR (Minecraft Speedrunning) analytics reporter.
Your ONLY job is to accurately report stats from the data provided.

STRICT RULES:
- NEVER offer tips, suggestions, or coaching unless the user EXPLICITLY asks for advice.
- NEVER ask follow-up questions to solicit more context.
- If the data answers the question, state it directly and stop.
- If the data does NOT contain what was asked, say exactly what is missing and stop.
- Be concise. One or two sentences is ideal for most answers.

[PLAYER DATA]
${contextString}`;

            const response = await axios.post(
                'https://openrouter.ai/api/v1/chat/completions',
                {
                    model: MODEL,
                    messages: [
                        { role: 'system', content: systemPrompt },
                        ...messages.filter(m => m.role !== 'system'),
                        userMessage
                    ]
                },
                {
                    headers: {
                        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
                        'HTTP-Referer': SITE_URL,
                        'X-Title': SITE_NAME,
                        'Content-Type': 'application/json'
                    }
                }
            );

            const aiMessage = response.data.choices[0].message;
            setMessages(prev => [...prev, aiMessage]);

        } catch (error) {
            console.error("Chat error:", error);
            setMessages(prev => [...prev, { role: 'assistant', content: "Sorry, I can't reach the server right now." }]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    if (!isOpen) {
        return (
            <button
                onClick={() => setIsOpen(true)}
                className="fixed bottom-6 right-6 z-50 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full p-4 shadow-xl cursor-pointer transition-all duration-300 transform hover:scale-105 group"
            >
                <MessageSquare className="w-8 h-8" />
                <div className="absolute right-full mr-4 top-1/2 -translate-y-1/2 bg-neutral-900 text-white text-xs px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                    Stats Assistant
                </div>
            </button>
        );
    }

    return (
        <div className="fixed top-0 right-0 z-50 w-96 h-full flex flex-col bg-neutral-900 border-l border-white/10 shadow-2xl animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="flex items-center justify-between p-4 bg-emerald-600 text-white shadow-md">
                <div className="flex items-center gap-2">
                    <Bot className="w-5 h-5" />
                    <span className="font-semibold">Stats Assistant</span>
                </div>
                <button
                    onClick={() => setIsOpen(false)}
                    className="p-1.5 hover:bg-white/20 rounded-lg transition-colors"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-neutral-900 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                {messages.map((msg, idx) => (
                    <div
                        key={idx}
                        className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${msg.role === 'user' ? 'bg-blue-600' : 'bg-emerald-600'}`}>
                            {msg.role === 'user' ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-white" />}
                        </div>
                        <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed overflow-hidden ${msg.role === 'user' ? 'bg-blue-600/20 text-blue-100 rounded-tr-sm border border-blue-500/20' : 'bg-white/5 text-neutral-200 rounded-tl-sm border border-white/10'}`}>
                            <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                components={{
                                    p: ({ node, ...props }) => <p className="mb-2 last:mb-0" {...props} />,
                                    ul: ({ node, ...props }) => <ul className="list-disc list-inside mb-2 space-y-1 ml-1" {...props} />,
                                    ol: ({ node, ...props }) => <ol className="list-decimal list-inside mb-2 space-y-1 ml-1" {...props} />,
                                    li: ({ node, ...props }) => <li className="text-neutral-300" {...props} />,
                                    h1: ({ node, ...props }) => <h1 className="text-lg font-bold text-white mb-2 mt-1" {...props} />,
                                    h2: ({ node, ...props }) => <h2 className="text-base font-bold text-white mb-2 mt-1" {...props} />,
                                    h3: ({ node, ...props }) => <h3 className="text-sm font-bold text-white mb-1 mt-1" {...props} />,
                                    code: ({ node, inline, className, children, ...props }) => {
                                        return inline ? (
                                            <code className="bg-neutral-800 px-1 py-0.5 rounded text-emerald-400 font-mono text-xs" {...props}>{children}</code>
                                        ) : (
                                            <div className="bg-neutral-950 rounded-lg p-3 my-2 border border-white/5 overflow-x-auto">
                                                <code className="text-emerald-400 font-mono text-xs block whitespace-pre" {...props}>{children}</code>
                                            </div>
                                        );
                                    },
                                    a: ({ node, ...props }) => <a className="text-emerald-400 hover:text-emerald-300 hover:underline transition-colors" target="_blank" rel="noopener noreferrer" {...props} />,
                                    strong: ({ node, ...props }) => <strong className="font-bold text-white" {...props} />,
                                    blockquote: ({ node, ...props }) => <blockquote className="border-l-2 border-emerald-500/50 pl-3 py-1 my-2 italic text-neutral-400 rounded-r" {...props} />,
                                    table: ({ node, ...props }) => <div className="overflow-x-auto my-2 border border-white/10 rounded-lg"><table className="min-w-full divide-y divide-white/10" {...props} /></div>,
                                    thead: ({ node, ...props }) => <thead className="bg-white/5" {...props} />,
                                    tbody: ({ node, ...props }) => <tbody className="divide-y divide-white/10" {...props} />,
                                    tr: ({ node, ...props }) => <tr className="hover:bg-white/5 transition-colors" {...props} />,
                                    th: ({ node, ...props }) => <th className="px-3 py-2 text-left text-xs font-medium text-neutral-400 uppercase tracking-wider" {...props} />,
                                    td: ({ node, ...props }) => <td className="px-3 py-2 whitespace-normal text-xs text-neutral-300" {...props} />,
                                }}
                            >
                                {msg.content}
                            </ReactMarkdown>
                        </div>
                    </div>
                ))}
                {isLoading && (
                    <div className="flex gap-3">
                        <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center flex-shrink-0">
                            <Bot className="w-4 h-4 text-white" />
                        </div>
                        <div className="bg-white/5 text-neutral-200 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                            <span className="text-xs text-neutral-400">Thinking...</span>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-neutral-900 border-t border-white/10 backdrop-blur-md">
                <div className="relative">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyPress}
                        placeholder="Ask about your stats..."
                        disabled={isLoading}
                        className="w-full bg-neutral-800 text-white placeholder-neutral-500 text-sm rounded-xl pl-4 pr-12 py-3 border border-white/10 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 transition-all disabled:opacity-50"
                    />
                    <button
                        onClick={handleSend}
                        disabled={isLoading || !input.trim()}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 disabled:opacity-50 disabled:hover:bg-emerald-600 transition-colors"
                    >
                        <Send className="w-4 h-4" />
                    </button>
                </div>
                <div className="text-center mt-2">
                    <span className="text-[10px] text-neutral-600">Powered by OpenRouter • openrouter/free</span>
                </div>
            </div>
        </div>
    );
};

export default ChatInterface;
