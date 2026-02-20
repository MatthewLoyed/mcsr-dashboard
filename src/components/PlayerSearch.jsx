import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Loader2 } from 'lucide-react';
import axios from 'axios';

const BASE_URL = 'https://api.mcsrranked.com';

// Shared cache
let leaderboardCache = null;

async function fetchLeaderboard() {
    if (leaderboardCache) return leaderboardCache;
    try {
        const res = await axios.get(`${BASE_URL}/leaderboard`, { params: { count: 150 } });
        const users = res.data?.data?.users || [];
        leaderboardCache = users;
        return users;
    } catch {
        return [];
    }
}

function fuzzyFilter(players, query) {
    if (!query) return [];
    const q = query.toLowerCase();
    return players
        .filter(p => p.nickname.toLowerCase().includes(q))
        .slice(0, 10);
}

const PlayerSearch = ({
    variant = 'hero', // 'hero' | 'compact'
    placeholder = "Search player...",
    autoFocus = false,
    className = ''
}) => {
    const [nickname, setNickname] = useState('');
    const [suggestions, setSuggestions] = useState([]);
    const [directResult, setDirectResult] = useState(null);
    const [searching, setSearching] = useState(false);
    const [leaderboard, setLeaderboard] = useState([]);
    const [open, setOpen] = useState(false);

    const debounceRef = useRef(null);
    const containerRef = useRef(null);
    const navigate = useNavigate();

    // Load leaderboard
    useEffect(() => {
        if (!leaderboardCache) {
            fetchLeaderboard().then(setLeaderboard);
        } else {
            setLeaderboard(leaderboardCache);
        }
    }, []);

    // Close on click outside
    useEffect(() => {
        const handler = (e) => {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    // Search logic
    useEffect(() => {
        const trimmed = nickname.trim();

        if (debounceRef.current) clearTimeout(debounceRef.current);
        setSuggestions([]);
        setDirectResult(null);

        if (trimmed.length < 1) {
            setSearching(false);
            setOpen(false);
            return;
        }

        // Local filter
        const local = fuzzyFilter(leaderboard, trimmed);
        setSuggestions(local);
        // Direct match?
        const exactInLocal = leaderboard.find(p => p.nickname.toLowerCase() === trimmed.toLowerCase());

        // If we have local results, open immediately
        if (local.length > 0) setOpen(true);

        // Debounce direct API for non-leaderboard players
        debounceRef.current = setTimeout(async () => {
            if (exactInLocal) return;

            setSearching(true);
            try {
                const res = await axios.get(`${BASE_URL}/users/${trimmed}`);
                const data = res.data?.data;
                if (data?.nickname) {
                    setSuggestions(prev => {
                        if (prev.find(p => p.uuid === data.uuid)) return prev;
                        return [...prev, { uuid: data.uuid, nickname: data.nickname, eloRate: data.eloRate, eloRank: data.eloRank }];
                    });
                    setOpen(true);
                } else if (local.length === 0) {
                    setDirectResult('not-found');
                    setOpen(true);
                }
            } catch {
                if (local.length === 0) {
                    setDirectResult('not-found');
                    setOpen(true);
                }
            } finally {
                setSearching(false);
            }
        }, 450);

        return () => clearTimeout(debounceRef.current);
    }, [nickname, leaderboard]);

    const goToPlayer = useCallback((name) => {
        setOpen(false);
        setNickname(''); // Clear Input on nav? maybe depends on variant
        navigate(`/dashboard/${name}`);
    }, [navigate]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const trimmed = nickname.trim();
        if (!trimmed) return;
        const target = suggestions.length > 0 ? suggestions[0].nickname : trimmed;
        goToPlayer(target);
    };

    // Styling variants
    const isHero = variant === 'hero';

    // Container styles
    const containerClasses = isHero
        ? "w-full max-w-md relative"
        : "relative w-64";

    // Input wrapper styles
    const wrapperClasses = isHero
        ? `relative bg-neutral-900 border border-white/10 shadow-2xl p-2 flex items-center transition-all duration-200 ${open && (suggestions.length > 0 || directResult) ? 'rounded-t-xl rounded-b-none border-b-transparent' : 'rounded-xl'}`
        : `relative bg-neutral-800/50 border border-white/5 flex items-center transition-all duration-200 ${open && (suggestions.length > 0 || directResult) ? 'rounded-t-lg rounded-b-none border-b-transparent bg-neutral-900' : 'rounded-full'}`;

    // Input styles
    const inputClasses = isHero
        ? "flex-1 bg-transparent border-none focus:ring-0 text-white placeholder:text-neutral-600 px-4 py-2 text-lg outline-none"
        : "flex-1 bg-transparent border-none focus:ring-0 text-white placeholder:text-neutral-500 px-3 py-1.5 text-sm outline-none w-full";

    // Icon size
    const iconSize = isHero ? "w-6 h-6" : "w-4 h-4";

    return (
        <div className={`${containerClasses} ${className}`} ref={containerRef}>
            <form onSubmit={handleSubmit} className="relative group">
                {isHero && <div className="absolute inset-0 bg-gradient-to-r from-emerald-500 to-cyan-500 rounded-xl blur opacity-25 group-hover:opacity-40 transition duration-500" />}

                <div className={wrapperClasses}>
                    {searching
                        ? <Loader2 className={`${iconSize} text-emerald-500 ${isHero ? 'ml-3' : 'ml-2.5'} animate-spin flex-shrink-0`} />
                        : <Search className={`${iconSize} text-neutral-500 ${isHero ? 'ml-3' : 'ml-2.5'} flex-shrink-0 group-focus-within:text-emerald-400 transition-colors`} />
                    }
                    <input
                        type="text"
                        value={nickname}
                        onChange={(e) => setNickname(e.target.value)}
                        onFocus={() => { if (suggestions.length > 0 || directResult) setOpen(true); }}
                        placeholder={placeholder}
                        className={inputClasses}
                        autoFocus={autoFocus}
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck="false"
                    />
                    {isHero && (
                        <button
                            type="submit"
                            className="bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold px-6 py-2 rounded-lg transition-colors flex items-center gap-2"
                        >
                            Analyze <ArrowRight className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </form>

            {/* Dropdown Results */}
            {open && (suggestions.length > 0 || (directResult === 'not-found' && nickname.trim().length >= 2)) && (
                <div className={`absolute w-full bg-neutral-900 border border-white/10 border-t-0 shadow-2xl z-50 overflow-hidden ${isHero ? 'rounded-b-xl top-full' : 'rounded-b-lg top-full left-0'}`}>
                    {suggestions.map((p, i) => (
                        <button
                            key={p.uuid || p.nickname}
                            onClick={() => goToPlayer(p.nickname)}
                            className={`w-full flex items-center gap-3 ${isHero ? 'px-4 py-2.5' : 'px-3 py-2'} hover:bg-white/5 transition-colors text-left group/item ${i < suggestions.length - 1 ? 'border-b border-white/5' : ''}`}
                        >
                            {p.uuid ? (
                                <div
                                    className={`${isHero ? 'w-8 h-8' : 'w-6 h-6'} rounded flex-shrink-0 relative overflow-hidden bg-neutral-800`}
                                >
                                    <div
                                        className="absolute inset-0 w-full h-full"
                                        style={{
                                            backgroundImage: `url('https://vzge.me/processedskin/${p.uuid}')`,
                                            backgroundSize: '800%',
                                            backgroundPosition: '-100% -100%',
                                            imageRendering: 'pixelated'
                                        }}
                                    />
                                </div>
                            ) : (
                                <div className={`${isHero ? 'w-8 h-8' : 'w-6 h-6'} rounded bg-neutral-800 flex-shrink-0`} />
                            )}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-baseline gap-2">
                                    <span className={`text-white font-medium ${isHero ? 'text-sm' : 'text-xs'}`}>{p.nickname}</span>
                                    {p.eloRank && isHero && (
                                        <span className="text-neutral-500 text-xs">#{p.eloRank}</span>
                                    )}
                                </div>
                                {p.eloRate && (
                                    <div className="text-neutral-500 text-[10px] leading-none mt-0.5">{p.eloRate} ELO</div>
                                )}
                            </div>
                        </button>
                    ))}

                    {suggestions.length === 0 && directResult === 'not-found' && (
                        <div className={`${isHero ? 'px-4 py-3' : 'px-3 py-2.5'} text-left`}>
                            <span className="text-neutral-500 text-xs">No player found</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default PlayerSearch;
