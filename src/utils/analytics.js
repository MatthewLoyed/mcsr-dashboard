/**
 * analytics.js
 *
 * Single source of truth for all pure dashboard compute functions.
 * Each function takes raw match data + playerUuid and returns a plain object/array.
 * Components import from here; Dashboard.jsx calls these once and passes the results
 * via analyticsContext to ChatInterface.
 */

import { filteredAvg } from './stats';

// ─── Phase definitions ──────────────────────────────────────────────────────

const SPLIT_MILESTONE_ORDER = [
    { event: 'story.enter_the_end', split: 'End' },
    { event: 'story.follow_ender_eye', split: 'Stronghold' },
    { event: 'projectelo.timeline.blind_travel', split: 'Blind' },
    { event: 'nether.find_fortress', split: 'Fortress' },
    { event: 'nether.find_bastion', split: 'Bastion' },
    { event: 'story.enter_the_nether', split: 'Nether' },
];

const DEATH_SPLITS = ['Overworld', 'Nether', 'Bastion', 'Fortress', 'Blind', 'Stronghold', 'End'];

const DEATH_EVENT_TYPES = new Set([
    'projectelo.timeline.death',
    'projectelo.timeline.death_spawnpoint',
]);

const TIME_LOSS_PHASES = [
    { key: 'Overworld', color: '#22c55e', from: null, to: 'story.enter_the_nether' },
    { key: 'Enter Nether → Bastion', color: '#f97316', from: 'story.enter_the_nether', to: 'nether.find_bastion' },
    { key: 'Bastion', color: '#eab308', from: 'nether.find_bastion', to: 'nether.find_fortress' },
    { key: 'Fortress', color: '#ef4444', from: 'nether.find_fortress', to: 'projectelo.timeline.blind_travel' },
    { key: 'Blind → Stronghold', color: '#a855f7', from: 'projectelo.timeline.blind_travel', to: 'story.follow_ender_eye' },
    { key: 'Stronghold', color: '#06b6d4', from: 'story.follow_ender_eye', to: 'story.enter_the_end' },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function findEventTime(events, type) {
    const ev = events.find(e => e.type === type);
    return ev ? ev.time : null;
}

function getUserEvents(match, playerUuid) {
    return (match.timelines || [])
        .filter(e => e.uuid === playerUuid)
        .sort((a, b) => a.time - b.time);
}

function formatSeedName(raw) {
    return raw ? raw.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : raw;
}

// ─── Compute functions ────────────────────────────────────────────────────────

/**
 * Death distribution by run phase (Overworld, Nether, Bastion, Fortress, Blind, Stronghold, End).
 * @returns {{ [split: string]: number }}
 */
export function computeDeathDistribution(matches, playerUuid) {
    const counts = Object.fromEntries(DEATH_SPLITS.map(s => [s, 0]));

    for (const match of matches) {
        const sorted = [...(match.timelines || [])].sort((a, b) => a.time - b.time);
        const userDeaths = sorted.filter(e => e.uuid === playerUuid && DEATH_EVENT_TYPES.has(e.type));

        for (const death of userDeaths) {
            const userEventsBefore = sorted.filter(e => e.uuid === playerUuid && e.time < death.time);
            let split = 'Overworld';
            for (const { event, split: s } of SPLIT_MILESTONE_ORDER) {
                if (userEventsBefore.some(e => e.type === event)) { split = s; break; }
            }
            counts[split]++;
        }
    }
    return counts;
}

/**
 * Average overworld time (enter-nether) grouped by seed type.
 * @returns {{ name: string, rawName: string, avgMs: number, count: number, removed: number }[]}
 *          Sorted slowest-first.
 */
export function computeSeedStats(matches, playerUuid) {
    if (!matches || !playerUuid) return [];
    const rawMap = {};

    matches.forEach(m => {
        const type = m.seedType;
        if (!type) return;
        const enterNether = getUserEvents(m, playerUuid).find(e => e.type === 'story.enter_the_nether');
        if (!enterNether) return;
        if (!rawMap[type]) rawMap[type] = [];
        rawMap[type].push(enterNether.time);
    });

    return Object.entries(rawMap)
        .map(([name, values]) => {
            const { avg, count, removed } = filteredAvg(values);
            return { name: formatSeedName(name), rawName: name, avgMs: Math.round(avg), count, removed };
        })
        .filter(d => d.count >= 2)
        .sort((a, b) => b.avgMs - a.avgMs)
        .slice(0, 7);
}

/**
 * Average bastion split (bastion-enter → fortress-enter) per bastion type.
 * @returns {{ name: string, avgMs: number, count: number, removed: number }[]}
 *          Sorted slowest-first.
 */
export function computeBastionStats(matches, playerUuid) {
    if (!matches || !playerUuid) return [];
    const raw = { BRIDGE: [], HOUSING: [], STABLES: [], TREASURE: [] };

    matches.forEach(m => {
        const type = m.bastionType;
        if (!type || !raw[type]) return;
        const userEvents = getUserEvents(m, playerUuid);
        const bastionEnter = userEvents.find(e => e.type === 'nether.find_bastion');
        const fortressEnter = userEvents.find(e => e.type === 'nether.find_fortress');
        if (!bastionEnter || !fortressEnter) return;
        const duration = fortressEnter.time - bastionEnter.time;
        if (duration > 0) raw[type].push(duration);
    });

    return Object.entries(raw)
        .map(([name, values]) => {
            const { avg, count, removed } = filteredAvg(values);
            return { name, avgMs: Math.round(avg), count, removed };
        })
        .filter(d => d.count > 0)
        .sort((a, b) => b.avgMs - a.avgMs);
}

/**
 * Average time spent in each run phase (Biggest Time Loss chart).
 * @returns {{ key: string, color: string, avgMs: number, count: number, removed: number }[]}
 *          Sorted slowest-first.
 */
export function computeTimeLoss(matches, playerUuid) {
    if (!matches?.length || !playerUuid) return [];
    const raw = Object.fromEntries(TIME_LOSS_PHASES.map(p => [p.key, []]));

    for (const match of matches) {
        const userEvents = getUserEvents(match, playerUuid);
        if (!userEvents.length) continue;

        for (const phase of TIME_LOSS_PHASES) {
            const fromTime = phase.from === null ? 0 : findEventTime(userEvents, phase.from);
            const toTime = findEventTime(userEvents, phase.to);
            if (fromTime === null || toTime === null || toTime <= fromTime) continue;
            raw[phase.key].push(toTime - fromTime);
        }
    }

    return TIME_LOSS_PHASES
        .map(phase => {
            const { avg, count, removed } = filteredAvg(raw[phase.key]);
            return { key: phase.key, color: phase.color, avgMs: Math.round(avg), count, removed };
        })
        .filter(d => d.count > 0)
        .sort((a, b) => b.avgMs - a.avgMs);
}

// Re-export phase/split constants for use in component rendering
export { TIME_LOSS_PHASES, DEATH_SPLITS, SPLIT_MILESTONE_ORDER };
