/**
 * localStorage cache for MCSR Ranked match detail data.
 * Cache key: mcsr_{player}_{season}
 * Since match history is append-only, we can cache indefinitely and only
 * ever fetch details for new match IDs not already in the cache.
 */

const CACHE_VERSION = 1;

function getCacheKey(player, season) {
    return `mcsr_v${CACHE_VERSION}_${player.toLowerCase()}_s${season}`;
}

/**
 * Returns the cached data for a player/season, or null if not found.
 * Shape: { matchDetails: { [matchId]: detailObject }, cachedAt: timestamp }
 */
export function getCache(player, season) {
    try {
        const raw = localStorage.getItem(getCacheKey(player, season));
        if (!raw) return null;
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

/**
 * Saves the full cache object for a player/season.
 */
export function setCache(player, season, data) {
    try {
        const payload = { ...data, cachedAt: Date.now() };
        localStorage.setItem(getCacheKey(player, season), JSON.stringify(payload));
    } catch (e) {
        // localStorage can throw if quota exceeded — fail silently
        console.warn('Cache write failed:', e.message);
    }
}

/**
 * Merges new match details into the existing cache and saves.
 * @param {string} player
 * @param {number} season
 * @param {{ [id]: object }} newDetails  - map of matchId -> detail object
 */
export function mergeCache(player, season, newDetails) {
    const existing = getCache(player, season) || { matchDetails: {} };
    const merged = {
        matchDetails: { ...existing.matchDetails, ...newDetails }
    };
    setCache(player, season, merged);
    return merged;
}

/**
 * Returns the set of match IDs already cached for a player/season.
 */
export function getCachedIds(player, season) {
    const cache = getCache(player, season);
    if (!cache) return new Set();
    return new Set(Object.keys(cache.matchDetails).map(Number));
}
