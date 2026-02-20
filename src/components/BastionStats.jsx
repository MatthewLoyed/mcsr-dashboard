import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid } from 'recharts';
import { computeBastionStats } from '../utils/analytics';
export { computeBastionStats };

const BASTION_COLORS = {
    'BRIDGE': '#f59e0b',
    'HOUSING': '#ef4444',
    'STABLES': '#3b82f6',
    'TREASURE': '#10b981'
};


const BastionStats = ({ matches, playerUuid }) => {
    const stats = useMemo(() => computeBastionStats(matches, playerUuid), [matches, playerUuid]);

    if (!stats.length) return null;

    const formatTime = (ms) => {
        const mins = Math.floor(ms / 60000);
        const secs = Math.floor((ms % 60000) / 1000);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div className="bg-neutral-900/40 border border-white/5 rounded-2xl p-6">
            <div className="flex items-baseline justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">Avg Bastion Time</h3>
                <span className="text-xs text-neutral-500">enter → fortress</span>
            </div>
            <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats} layout="vertical" margin={{ top: 4, right: 60, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#262626" horizontal={false} />
                        <XAxis type="number" stroke="#525252" fontSize={12} tickLine={false} axisLine={false} tickFormatter={formatTime} />
                        <YAxis type="category" dataKey="name" stroke="#525252" fontSize={12} tickLine={false} axisLine={false} width={70} />
                        <Tooltip
                            cursor={{ fill: '#ffffff', opacity: 0.05 }}
                            content={({ active, payload }) => {
                                if (!active || !payload?.length) return null;
                                const { avgMs, count, removed } = payload[0].payload;
                                return (
                                    <div className="bg-neutral-900 border border-white/10 rounded-lg px-3 py-2 text-sm">
                                        <div className="font-bold text-white">{formatTime(avgMs)}</div>
                                        <div className="text-neutral-400">{count} match{count !== 1 ? 'es' : ''}</div>
                                        {removed > 0 && (
                                            <div className="text-amber-500/70 text-xs mt-0.5">{removed} outlier{removed !== 1 ? 's' : ''} removed</div>
                                        )}
                                    </div>
                                );
                            }}
                        />
                        <Bar dataKey="avgMs" radius={[0, 4, 4, 0]} barSize={22} label={{ position: 'right', fontSize: 11, fill: '#737373', formatter: formatTime }}>
                            {stats.map((entry) => (
                                <Cell key={entry.name} fill={BASTION_COLORS[entry.name] || '#8884d8'} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <div className="flex gap-4 justify-center mt-2 text-xs text-neutral-500">
                {stats.map(s => (
                    <div key={s.name} className="flex flex-col items-center">
                        <span className="font-bold mb-0.5" style={{ color: BASTION_COLORS[s.name] }}>{s.name}</span>
                        <span>{s.count} match{s.count !== 1 ? 'es' : ''}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default BastionStats;
