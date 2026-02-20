import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid } from 'recharts';
import { computeDeathDistribution, DEATH_SPLITS, SPLIT_MILESTONE_ORDER } from '../utils/analytics';
export { computeDeathDistribution };

const SPLITS = [
    { key: 'Overworld', color: '#22c55e' },
    { key: 'Nether', color: '#f97316' },
    { key: 'Bastion', color: '#eab308' },
    { key: 'Fortress', color: '#ef4444' },
    { key: 'Blind', color: '#a855f7' },
    { key: 'Stronghold', color: '#06b6d4' },
    { key: 'End', color: '#6366f1' },
];

// ─── Component ────────────────────────────────────────────────────────────────

const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="bg-neutral-900 border border-white/10 rounded-lg px-3 py-2 text-sm">
            <span className="text-white font-bold">{payload[0].value}</span>
            <span className="text-neutral-400 ml-1">death{payload[0].value !== 1 ? 's' : ''}</span>
        </div>
    );
};

const DeathDistribution = ({ deathCounts, totalMatches }) => {
    const data = SPLITS
        .map(s => ({ name: s.key, deaths: deathCounts[s.key] || 0, color: s.color }))
        .filter(d => d.deaths > 0);

    const totalDeaths = Object.values(deathCounts).reduce((a, b) => a + b, 0);

    if (totalDeaths === 0) {
        return (
            <div className="bg-neutral-900/40 border border-white/5 rounded-2xl p-6">
                <h3 className="text-lg font-semibold text-white mb-2">Death Distribution</h3>
                <p className="text-neutral-500 text-sm">No deaths recorded this season.</p>
            </div>
        );
    }

    return (
        <div className="bg-neutral-900/40 border border-white/5 rounded-2xl p-6">
            <div className="flex items-baseline justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">Death Distribution</h3>
                <span className="text-xs text-neutral-500">
                    {totalDeaths} death{totalDeaths !== 1 ? 's' : ''} / {totalMatches} matches
                </span>
            </div>
            <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#262626" vertical={false} />
                        <XAxis
                            dataKey="name"
                            stroke="#525252"
                            fontSize={11}
                            tickLine={false}
                            axisLine={false}
                        />
                        <YAxis
                            stroke="#525252"
                            fontSize={11}
                            tickLine={false}
                            axisLine={false}
                            allowDecimals={false}
                        />
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: '#ffffff08' }} />
                        <Bar dataKey="deaths" radius={[4, 4, 0, 0]}>
                            {data.map((entry, i) => (
                                <Cell key={i} fill={entry.color} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
            {/* Split legend with counts */}
            <div className="flex flex-wrap gap-3 mt-3 justify-center">
                {data.map(d => (
                    <div key={d.name} className="flex items-center gap-1.5 text-xs text-neutral-400">
                        <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: d.color }} />
                        <span>{d.name}</span>
                        <span className="font-bold text-white">{d.deaths}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default DeathDistribution;
