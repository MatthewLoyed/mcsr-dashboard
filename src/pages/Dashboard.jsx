import React, { useEffect, useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import { Loader2, Timer, Trophy, RefreshCw } from 'lucide-react';

import {
    computeDeathDistribution,
    computeSeedStats,
    computeBastionStats,
    computeTimeLoss,
} from '../utils/analytics';
import BastionStats from '../components/BastionStats';
import SeedStats from '../components/SeedStats';
import DeathDistribution from '../components/DeathDistribution';
import TimeLossBreakdown from '../components/TimeLossBreakdown';
import MatchAnalysis from '../components/MatchAnalysis';
import ChatInterface from '../components/ChatInterface';
import HeadAvatar from '../components/HeadAvatar';

const Dashboard = () => {
    const { nickname } = useParams();
    const [stats, setStats] = useState(null);
    const [detailedMatches, setDetailedMatches] = useState([]);
    const [summaries, setSummaries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [progress, setProgress] = useState({ fetched: 0, total: 0 });
    const [isFromCache, setIsFromCache] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                setProgress({ fetched: 0, total: 0 });

                // Step 1: Get user stats
                const userStats = await api.getUserStats(nickname);
                setStats(userStats);

                // Step 2: Get season number
                const firstPage = await api.getRecentMatches(nickname, 0, 1);
                const season = firstPage?.[0]?.season;
                if (!season) throw new Error('Could not determine current season from match data.');

                // Total ranked matches this season
                const totalCount = userStats?.statistics?.season?.playedMatches?.ranked || 100;

                // Step 3: Load season data
                const { matchDetails, summaries: allSummaries, isFromCache: cached } =
                    await api.loadSeasonData(nickname, season, totalCount, (fetched, total) => {
                        setProgress({ fetched, total });
                    });

                const ordered = allSummaries
                    .map(s => matchDetails[s.id])
                    .filter(Boolean);

                setSummaries(allSummaries);
                setDetailedMatches(ordered);
                setIsFromCache(cached);
            } catch (err) {
                console.error(err);
                setError('Failed to load data. Player might not exist.');
            } finally {
                setLoading(false);
            }
        };

        if (nickname) {
            fetchData();
        }
    }, [nickname]);

    // ── Derived stats ──────────────────────────────────────────────────────────

    const deathCounts = useMemo(() => {
        if (!detailedMatches.length || !stats?.uuid) return {};
        return computeDeathDistribution(detailedMatches, stats.uuid);
    }, [detailedMatches, stats]);

    const seedStats = useMemo(
        () => computeSeedStats(detailedMatches, stats?.uuid),
        [detailedMatches, stats]
    );

    const bastionStats = useMemo(
        () => computeBastionStats(detailedMatches, stats?.uuid),
        [detailedMatches, stats]
    );

    const timeLossStats = useMemo(
        () => computeTimeLoss(detailedMatches, stats?.uuid),
        [detailedMatches, stats]
    );

    // Pre-built context object passed to ChatInterface — single source of truth,
    // no re-computation inside the chat component.
    const analyticsContext = useMemo(() => {
        if (!stats) return null;
        const season = stats?.statistics?.season;
        const wins = season?.wins?.ranked || 0;
        const losses = season?.loses?.ranked || 0;
        const total = summaries.length;

        const worstSeed = seedStats.length ? seedStats[0] : null;
        const worstBastion = bastionStats.length ? bastionStats[0] : null;
        const slowestPhase = timeLossStats.length ? timeLossStats[0] : null;

        // Best and average finish time — same source as the UI header
        const bestTime = season?.bestTime?.ranked ?? null;
        const avgTime = (season?.completions?.ranked > 0)
            ? Math.round(season.completionTime.ranked / season.completions.ranked)
            : null;

        return {
            playerName: stats.nickname,
            eloRank: stats.eloRank,
            eloRate: stats.eloRate,
            totalMatches: total,
            wins,
            losses,
            forfeits: total - wins - losses,
            winRate: total > 0 ? Math.round((wins / total) * 100) : 0,
            bestTime,                          // ms, fastest run this season
            avgTime,                           // ms, avg completion time (wins only)
            deathCounts,                       // { Overworld, Nether, Bastion, Fortress, Blind, Stronghold, End }
            seedStats,                         // [{ name, avgMs, count }] slowest-first
            bastionStats,                      // [{ name, avgMs, count }] slowest-first
            timeLossStats,                     // [{ key, avgMs, count }] slowest phase first
            worstOverworldType: worstSeed
                ? { name: worstSeed.name, avgMs: worstSeed.avgMs, count: worstSeed.count }
                : null,
            worstBastionType: worstBastion
                ? { name: worstBastion.name, avgMs: worstBastion.avgMs, count: worstBastion.count }
                : null,
            slowestPhase: slowestPhase
                ? { name: slowestPhase.key, avgMs: slowestPhase.avgMs, count: slowestPhase.count }
                : null,
        };
    }, [stats, summaries, deathCounts, seedStats, bastionStats, timeLossStats]);

    const formatTime = (ms) => {
        if (!ms || isNaN(ms)) return '-';
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    };

    // ── Loading state ──────────────────────────────────────────────────────────

    if (loading) {
        const hasProgress = progress.total > 0;
        const pct = hasProgress ? Math.round((progress.fetched / progress.total) * 100) : null;
        return (
            <div className="flex flex-col items-center justify-center h-[50vh] gap-4">
                <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
                {hasProgress ? (
                    <div className="w-64 text-center">
                        <div className="text-neutral-400 text-sm mb-2">
                            Analyzing season data… {progress.fetched}/{progress.total} matches
                        </div>
                        <div className="h-1.5 w-full bg-neutral-800 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                                style={{ width: `${pct}%` }}
                            />
                        </div>
                    </div>
                ) : (
                    <p className="text-neutral-500 text-sm">Loading stats…</p>
                )}
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center p-12 bg-red-500/10 rounded-xl border border-red-500/20 text-red-200">
                <h2 className="text-xl font-bold mb-2">Error</h2>
                <p>{error}</p>
            </div>
        );
    }

    if (!stats) return null;

    // ── Season stat helpers ────────────────────────────────────────────────────

    const season = stats?.statistics?.season;
    const wins = season?.wins?.ranked || 0;
    const loses = season?.loses?.ranked || 0;
    const winRate = (wins + loses) > 0 ? Math.round((wins / (wins + loses)) * 100) : 0;
    const bestTime = season?.bestTime?.ranked;
    const avgTime = (season?.completions?.ranked > 0)
        ? (season.completionTime.ranked / season.completions.ranked)
        : null;

    const getRankTier = (elo) => {
        // Base styles for the badge container
        const base = "border font-extrabold tracking-wide";

        if (elo < 600) {
            const sub = Math.floor(elo / 200) + 1;
            return { name: `Coal ${sub}`, className: `${base} text-[#A8A8A8] bg-[#A8A8A8]/10 border-[#A8A8A8]/20` };
        }
        if (elo < 900) {
            const sub = Math.floor((elo - 600) / 100) + 1;
            return { name: `Iron ${sub}`, className: `${base} text-[#FCFCFC] bg-[#FCFCFC]/10 border-[#FCFCFC]/20` };
        }
        if (elo < 1200) {
            const sub = Math.floor((elo - 900) / 100) + 1;
            return { name: `Gold ${sub}`, className: `${base} text-[#FCA800] bg-[#FCA800]/10 border-[#FCA800]/20` };
        }
        if (elo < 1500) {
            const sub = Math.floor((elo - 1200) / 100) + 1;
            return { name: `Emerald ${sub}`, className: `${base} text-[#54FC54] bg-[#54FC54]/10 border-[#54FC54]/20` };
        }
        if (elo < 2000) {
            const sub = Math.min(Math.floor((elo - 1500) / 166.66) + 1, 3);
            return { name: `Diamond ${sub}`, className: `${base} text-[#54FCFC] bg-[#54FCFC]/10 border-[#54FCFC]/20` };
        }
        // Netherite: Special gradient text
        return {
            name: 'Netherite',
            // We use bg-clip-text for the gradient effect on the text itself, and a dark background for the pill
            className: `${base} text-transparent bg-clip-text bg-gradient-to-r from-[#A78BFA] to-[#A855F7] border border-purple-500/20 bg-purple-500/10`
        };
    };

    const tier = getRankTier(stats.eloRate || 0);

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-16">
            {/* ── Profile Header ── */}
            <div className="bg-neutral-900/50 border border-white/5 rounded-2xl p-6 backdrop-blur-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 p-32 bg-emerald-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
                <div className="flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
                    <div>
                        <div className="flex items-center gap-4 mb-2">
                            <HeadAvatar
                                uuid={stats.uuid}
                                size={64}
                                className="rounded-lg shadow-lg border-2 border-white/10"
                            />
                            <div>
                                <div className="flex items-center gap-3">
                                    <h1 className="text-3xl tracking-tight text-white flex items-center gap-3">
                                        <span className="font-extrabold text-white/30 text-2xl">#{stats.eloRank}</span>
                                        <span className="font-bold">{stats.nickname}</span>
                                    </h1>
                                    <span className={`px-2.5 py-0.5 rounded-full text-sm ${tier.className}`}>
                                        {tier.name}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-4 text-neutral-400 text-sm">
                            <span className="text-neutral-300 font-medium">Rank #{stats.eloRank || 'N/A'}</span>
                            <span className="font-mono text-neutral-500">ELO: {stats.eloRate || 0}</span>
                            {isFromCache && (
                                <span className="flex items-center gap-1 text-xs text-neutral-600 bg-neutral-900/50 px-2 py-0.5 rounded">
                                    <RefreshCw className="w-3 h-3" /> Cached
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Season Summary Stats (Horizontal) */}
                    <div className="flex divide-x divide-white/10 bg-black/20 rounded-xl border border-white/5 overflow-hidden">
                        <div className="px-6 py-3 flex flex-col items-center min-w-[100px]">
                            <span className="text-xs text-neutral-500 uppercase tracking-wider mb-1">Win Rate</span>
                            <span className="text-2xl font-bold text-white leading-none">{winRate}%</span>
                        </div>
                        <div className="px-6 py-3 flex flex-col items-center min-w-[100px]">
                            <span className="text-xs text-neutral-500 uppercase tracking-wider mb-1">Best Time</span>
                            <span className="text-2xl font-bold text-emerald-400 leading-none font-mono">{formatTime(bestTime)}</span>
                        </div>
                        <div className="px-6 py-3 flex flex-col items-center min-w-[100px]">
                            <span className="text-xs text-neutral-500 uppercase tracking-wider mb-1">Avg Time</span>
                            <span className="text-2xl font-bold text-neutral-200 leading-none font-mono">{formatTime(avgTime)}</span>
                        </div>
                        <div className="px-6 py-3 flex flex-col items-center min-w-[100px]">
                            <span className="text-xs text-neutral-500 uppercase tracking-wider mb-1">Matches</span>
                            <span className="text-2xl font-bold text-white leading-none">{summaries.length}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Main Grid Layout ── */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6">

                {/* Full Width: Time Loss Analysis */}
                <div className="lg:col-span-6">
                    <TimeLossBreakdown matches={detailedMatches} playerUuid={stats?.uuid} />
                </div>

                {/* Half Width: Stats & Splits */}
                <div className="lg:col-span-3">
                    <BastionStats matches={detailedMatches} playerUuid={stats?.uuid} />
                </div>
                <div className="lg:col-span-3">
                    <SeedStats matches={detailedMatches} playerUuid={stats?.uuid} />
                </div>

                {/* Full Width: Death Distribution */}
                <div className="lg:col-span-6">
                    <DeathDistribution
                        deathCounts={deathCounts}
                        totalMatches={summaries.length}
                    />
                </div>

                {/* Full Width: Recent Matches Table */}
                <div className="lg:col-span-6">
                    <div className="bg-neutral-900/40 border border-white/5 rounded-2xl p-6">
                        <h2 className="text-lg font-semibold text-white mb-4">Recent Matches</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {detailedMatches.slice(0, 15).map(match => {
                                if (!match) return null;
                                const isWin = match?.result?.uuid === stats.uuid;
                                const isDraw = match?.result?.uuid === null && !match?.forfeited;
                                const isForfeit = match?.result?.uuid === null && match?.forfeited;

                                let status = 'Loss';
                                let statusColor = 'bg-red-500/10 text-red-400 border-red-500/20';
                                if (isWin) {
                                    status = 'Win';
                                    statusColor = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
                                } else if (isDraw) {
                                    status = 'Draw';
                                    statusColor = 'bg-neutral-500/10 text-neutral-400 border-neutral-500/20';
                                } else if (isForfeit) {
                                    status = 'Forfeit';
                                    statusColor = 'bg-amber-500/10 text-amber-400 border-amber-500/20';
                                }

                                const opponent = match?.players?.find(p => p.uuid !== stats.uuid);
                                const completionTime = match?.result?.time;

                                return (
                                    <div key={match.id} className="relative bg-neutral-900/40 hover:bg-neutral-800/60 border border-white/5 hover:border-white/10 rounded-xl p-3 transition-all duration-300 flex items-center justify-between group">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-14 h-8 rounded-md flex items-center justify-center font-bold text-xs border ${statusColor}`}>
                                                {status}
                                            </div>
                                            <div>
                                                <div className="font-medium text-white text-sm flex items-center gap-1.5">
                                                    <span className="text-neutral-500 text-xs">vs</span>
                                                    {opponent ? opponent.nickname : 'Unknown'}
                                                </div>
                                                <div className="text-[10px] text-neutral-500 uppercase tracking-wide mt-0.5">
                                                    {match.seedType?.replace(/_/g, ' ') || 'Random'}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div className="font-mono text-white text-sm flex items-center justify-end gap-1.5">
                                                <Timer className="w-3 h-3 text-neutral-600" />
                                                {completionTime ? formatTime(completionTime) : 'DNF'}
                                            </div>
                                            <div className="text-[10px] text-neutral-600 mt-0.5">
                                                {match.date ? new Date(match.date * 1000).toLocaleDateString() : '-'}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>
            {/* Floating Chat Interface */}
            <ChatInterface analyticsContext={analyticsContext} />
        </div>
    );
};

export default Dashboard;
