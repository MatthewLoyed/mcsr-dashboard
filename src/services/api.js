import axios from 'axios';
import { getCache, getCachedIds, mergeCache } from './cache';

const BASE_URL = 'https://api.mcsrranked.com';

// How many match detail requests to fire at once
const DETAIL_BATCH_SIZE = 5;

class MCSRRankedAPI {
    constructor() {
        this.client = axios.create({
            baseURL: BASE_URL,
            timeout: 10000,
        });
    }

    async getUserStats(nickname) {
        try {
            const response = await this.client.get(`/users/${nickname}`);
            return response.data.data;
        } catch (error) {
            console.error(`Error fetching stats for ${nickname}:`, error);
            throw error;
        }
    }

    async getRecentMatches(nickname, page = 0, count = 20) {
        try {
            const response = await this.client.get(`/users/${nickname}/matches`, {
                params: { page, count }
            });
            return response.data.data;
        } catch (error) {
            console.error(`Error fetching matches for ${nickname}:`, error);
            throw error;
        }
    }

    async getMatchDetail(matchId) {
        try {
            const response = await this.client.get(`/matches/${matchId}`);
            return response.data.data;
        } catch (error) {
            console.error(`Error fetching match ${matchId}:`, error);
            throw error;
        }
    }

    /**
     * Fetches all match summaries for the current season.
     * The MCSR API max `count` is 100 and ignores the `page` param entirely.
     * So we always fetch the newest min(totalCount, 100) matches.
     *
     * @param {string} nickname
     * @param {number} season       - season number (integer from match.season)
     * @param {number} totalCount   - stats.statistics.season.playedMatches.ranked
     */
    async getAllSeasonMatchSummaries(nickname, season, totalCount) {
        const API_MAX = 100;
        const count = Math.min(totalCount, API_MAX);
        try {
            const res = await this.client.get(`/users/${nickname}/matches`, {
                params: { count }
            });
            const all = res.data.data || [];
            return all.filter(m => m.season === season);
        } catch (error) {
            console.error(`Error fetching season summaries for ${nickname}:`, error.message);
            throw error;
        }
    }

    /**
     * Fetches match details in parallel, batched DETAIL_BATCH_SIZE at a time.
     * @param {number[]} ids
     * @param {function} onProgress  - called with (fetched, total)
     */
    async getMatchDetailsBatched(ids, onProgress) {
        const results = {};
        let fetched = 0;

        for (let i = 0; i < ids.length; i += DETAIL_BATCH_SIZE) {
            const chunk = ids.slice(i, i + DETAIL_BATCH_SIZE);
            const settled = await Promise.allSettled(
                chunk.map(id => this.getMatchDetail(id))
            );
            settled.forEach((result, idx) => {
                if (result.status === 'fulfilled' && result.value) {
                    results[chunk[idx]] = result.value;
                }
            });
            fetched += chunk.length;
            if (onProgress) onProgress(fetched, ids.length);
        }

        return results;
    }

    /**
     * Main entry point for loading all season data with caching.
     * On first load: fetches everything, caches it.
     * On subsequent loads: hits cache, only fetches new matches.
     *
     * @param {string} nickname
     * @param {number} season       - season number (integer)
     * @param {number} totalCount   - stats.statistics.season.playedMatches.ranked
     * @param {function} onProgress - (fetched, total) for progress UI
     * @returns {{ matchDetails: { [id]: detail }, summaries: [], isFromCache: boolean }}
     */
    async loadSeasonData(nickname, season, totalCount, onProgress) {
        const cachedIds = getCachedIds(nickname, season);
        const hasCachedData = cachedIds.size > 0;

        // Step 1: Fetch all match summaries for the season in one request
        const allSummaries = await this.getAllSeasonMatchSummaries(nickname, season, totalCount);
        const allIds = allSummaries.map(m => m.id);

        // Step 2: Find which IDs are NOT in cache
        const newIds = allIds.filter(id => !cachedIds.has(id));

        if (newIds.length === 0 && hasCachedData) {
            // Nothing new — return cache directly
            const cached = getCache(nickname, season);
            return { matchDetails: cached.matchDetails, summaries: allSummaries, isFromCache: true };
        }

        // Step 3: Fetch details only for new matches
        const newDetails = await this.getMatchDetailsBatched(newIds, onProgress);

        // Step 4: Merge into cache and return full dataset
        const merged = mergeCache(nickname, season, newDetails);
        return { matchDetails: merged.matchDetails, summaries: allSummaries, isFromCache: false };
    }
}

export const api = new MCSRRankedAPI();
