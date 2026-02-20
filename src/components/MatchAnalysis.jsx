import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { Loader2 } from 'lucide-react';
import ChatInterface from './ChatInterface';

const LOCATION_COLORS = {
    'Nether': '#ef4444',
    'Overworld': '#3b82f6',
    'End': '#14532d',
    'Bastion': '#facc15', // yellow-400
    'Fortress': '#991b1b', // red-800
    'Finish': '#a855f7', // purple-500
};

const MatchAnalysis = ({ matches }) => {
    const [analysis, setAnalysis] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const analyzeMatches = async () => {
            if (!matches || matches.length === 0) return;

            setLoading(true);
            try {
                const recentMatches = matches.slice(0, 10);
                const details = await Promise.all(
                    recentMatches.map(async (m) => {
                        try {
                            return await api.getMatchDetail(m.id);
                        } catch (e) {
                            console.error(`Failed to fetch match ${m.id}`, e);
                            return null;
                        }
                    })
                );

                const stats = {
                    deaths: { Overworld: 0, Nether: 0, Bastion: 0, Fortress: 0, End: 0 },
                    splits: { nether: [], bastion: [], fortress: [], end: [], completion: [] }
                };

                details.forEach(match => {
                    if (!match) return;
                    // Sort timelines by time to ensure correct chronological order
                    const timelines = match.timelines || [];
                    const sortedTimelines = [...timelines].sort((a, b) => a.time - b.time);

                    const deathEvent = sortedTimelines.find(t => t.type === 'projectelo.timeline.death' || t.type === 'projectelo.timeline.death_spawnpoint');
                    if (deathEvent) {
                        const eventIndex = sortedTimelines.indexOf(deathEvent);
                        const precedingEvents = sortedTimelines.slice(0, eventIndex).reverse();

                        let location = 'Overworld';
                        const locationMap = {
                            'story.enter_the_end': 'End',
                            'nether.find_fortress': 'Fortress',
                            'nether.find_bastion': 'Bastion',
                            'story.enter_the_nether': 'Nether'
                        };

                        for (const event of precedingEvents) {
                            if (locationMap[event.type]) {
                                location = locationMap[event.type];
                                break;
                            }
                        }
                        stats.deaths[location]++;
                    }

                    const findTime = (type) => timelines.find(t => t.type === type)?.time;

                    const nether = findTime('story.enter_the_nether');
                    if (nether) stats.splits.nether.push(nether);

                    const bastion = findTime('nether.find_bastion');
                    if (bastion) stats.splits.bastion.push(bastion);

                    const fortress = findTime('nether.find_fortress');
                    if (fortress) stats.splits.fortress.push(fortress);

                    const end = findTime('story.enter_the_end');
                    if (end) stats.splits.end.push(end);

                    const dragon = findTime('projectelo.timeline.dragon_death');
                    if (dragon) stats.splits.completion.push(dragon);
                });

                setAnalysis(stats);
            } catch (err) {
                console.error("Analysis processing failed", err);
            } finally {
                setLoading(false);
            }
        };

        analyzeMatches();
    }, [matches]);

    if (!matches || matches.length === 0) return null;
    if (loading) return (
        <div className="flex flex-col items-center justify-center p-12 space-y-4">
            <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
            <p className="text-neutral-500 text-sm">Analyzing individual match timelines...</p>
        </div>
    );
    if (!analysis) return null;

    const deathData = Object.entries(analysis.deaths)
        .filter(([_, value]) => value > 0)
        .map(([name, value]) => ({ name, value }));

    const avgSplit = (arr) => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length / 1000) : 0;
    const splitData = [
        { name: 'Overworld', time: avgSplit(analysis.splits.nether) },
        { name: 'Bastion', time: avgSplit(analysis.splits.bastion) },
        { name: 'Fortress', time: avgSplit(analysis.splits.fortress) },
        { name: 'End', time: avgSplit(analysis.splits.end) },
        { name: 'Finish', time: avgSplit(analysis.splits.completion) },
    ];

    const hasSplits = splitData.some(d => d.time > 0);

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-neutral-900/40 border border-white/5 rounded-2xl p-6">
                <h3 className="text-lg font-semibold text-white mb-4">Death Distribution (Last 10)</h3>
                <div className="h-64 relative">
                    {deathData.length > 0 ? (
                        <>
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={deathData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={60}
                                        outerRadius={80}
                                        paddingAngle={5}
                                        dataKey="value"
                                    >
                                        {deathData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={LOCATION_COLORS[entry.name] || '#8884d8'} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        contentStyle={{ backgroundColor: '#171717', border: '1px solid #333', borderRadius: '8px' }}
                                        itemStyle={{ color: '#fff' }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                            <div className="flex flex-wrap gap-x-4 gap-y-2 justify-center mt-2">
                                {deathData.map((entry) => (
                                    <div key={entry.name} className="flex items-center gap-2 text-xs text-neutral-400">
                                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: LOCATION_COLORS[entry.name] || '#8884d8' }}></div>
                                        {entry.name}: {entry.value}
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="flex items-center justify-center h-full text-neutral-500 text-sm">No deaths in recent matches</div>
                    )}
                </div>
            </div>

            <div className="bg-neutral-900/40 border border-white/5 rounded-2xl p-6">
                <h3 className="text-lg font-semibold text-white mb-4">Avg Milestone Times (s)</h3>
                <div className="h-64">
                    {hasSplits ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={splitData} margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                                <XAxis
                                    dataKey="name"
                                    stroke="#525252"
                                    fontSize={12}
                                    tickLine={false}
                                    axisLine={false}
                                    interval={0}
                                />
                                <YAxis
                                    stroke="#525252"
                                    fontSize={12}
                                    tickLine={false}
                                    axisLine={false}
                                    tickFormatter={(value) => {
                                        const mins = Math.floor(value / 60);
                                        const secs = value % 60;
                                        return `${mins}:${secs.toString().padStart(2, '0')}`;
                                    }}
                                />
                                <Tooltip
                                    cursor={{ fill: '#ffffff', opacity: 0.05 }}
                                    contentStyle={{ backgroundColor: '#171717', border: '1px solid #333', borderRadius: '8px' }}
                                    itemStyle={{ color: '#fff' }}
                                    formatter={(value) => {
                                        const mins = Math.floor(value / 60);
                                        const secs = value % 60;
                                        return [`${mins}:${secs.toString().padStart(2, '0')}`, 'Avg Time'];
                                    }}
                                />
                                <Bar dataKey="time" radius={[4, 4, 0, 0]}>
                                    {splitData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={LOCATION_COLORS[entry.name] || '#10b981'} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="flex items-center justify-center h-full text-neutral-500 text-sm">No split data available</div>
                    )}
                </div>
            </div>
            {/* Chat Interface Integrated */}
            <ChatInterface analysisContext={analysis} />
        </div>
    );
};

export default MatchAnalysis;
