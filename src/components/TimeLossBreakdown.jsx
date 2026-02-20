import React, { useMemo } from 'react';
import {
    BarChart, Bar, XAxis, YAxis, Tooltip,
    ResponsiveContainer, CartesianGrid, Cell
} from 'recharts';
import { computeTimeLoss, TIME_LOSS_PHASES as PHASES } from '../utils/analytics';
export { computeTimeLoss };

const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const { avgMs, count, removed } = payload[0].payload;
    const mins = Math.floor(avgMs / 60000);
    const secs = Math.floor((avgMs % 60000) / 1000);
    return (
        <div className="bg-neutral-900 border border-white/10 rounded-lg px-3 py-2 text-sm">
            <div className="font-bold text-white">{mins}:{secs.toString().padStart(2, '0')}</div>
            <div className="text-neutral-400">{count} match{count !== 1 ? 'es' : ''}</div>
            {removed > 0 && (
                <div className="text-amber-500/70 text-xs mt-0.5">{removed} outlier{removed !== 1 ? 's' : ''} removed</div>
            )}
        </div>
    );
};

const TimeLossBreakdown = ({ matches, playerUuid }) => {
    const data = useMemo(() => computeTimeLoss(matches, playerUuid), [matches, playerUuid]);


    if (!data.length) return null;

    const slowest = data[0];
    const slowestMins = Math.floor(slowest.avgMs / 60000);
    const slowestSecs = Math.floor((slowest.avgMs % 60000) / 1000);

    const formatTick = (ms) => {
        const m = Math.floor(ms / 60000);
        const s = Math.floor((ms % 60000) / 1000);
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    return (
        <div className="bg-neutral-900/40 border border-white/5 rounded-2xl p-6">
            <div className="flex items-baseline justify-between mb-1">
                <h3 className="text-lg font-semibold text-white">Biggest Time Loss</h3>
                <span className="text-xs text-neutral-500">avg per phase</span>
            </div>
            <p className="text-xs text-amber-400 mb-4">
                Slowest phase: <span className="font-bold">{slowest.key}</span> ({slowestMins}:{slowestSecs.toString().padStart(2, '0')} avg)
            </p>
            <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} layout="vertical" margin={{ top: 4, right: 60, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#262626" horizontal={false} />
                        <XAxis type="number" stroke="#525252" fontSize={11} tickLine={false} axisLine={false} tickFormatter={formatTick} />
                        <YAxis type="category" dataKey="key" stroke="#525252" fontSize={11} tickLine={false} axisLine={false} width={148} />
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: '#ffffff08' }} />
                        <Bar dataKey="avgMs" radius={[0, 4, 4, 0]} barSize={22} label={{ position: 'right', fontSize: 11, fill: '#737373', formatter: formatTick }}>
                            {data.map((entry) => (
                                <Cell key={entry.key} fill={entry.color} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default TimeLossBreakdown;
