/**
 * IQR-based outlier filter.
 *
 * Drops values outside [Q1 - 1.5 * IQR, Q3 + 1.5 * IQR].
 * This is the same rule box-and-whisker plots use and is robust
 * against the very outliers you're trying to remove (unlike std-dev,
 * which gets dragged up by a 40-min afk run before it can exclude it).
 *
 * Falls back to the raw array when there are fewer than 4 values
 * (not enough data to meaningfully compute quartiles).
 *
 * @param {number[]} values - raw durations in any unit (ms, seconds, etc.)
 * @returns {{ filtered: number[], removed: number }} clean values + how many were dropped
 */
export function iqrFilter(values) {
    if (!values || values.length < 4) {
        return { filtered: values ?? [], removed: 0 };
    }

    const sorted = [...values].sort((a, b) => a - b);
    const n = sorted.length;

    const q1 = sorted[Math.floor(n * 0.25)];
    const q3 = sorted[Math.floor(n * 0.75)];
    const iqr = q3 - q1;

    const lo = q1 - 1.5 * iqr;
    const hi = q3 + 1.5 * iqr;

    const filtered = sorted.filter(v => v >= lo && v <= hi);
    return { filtered, removed: n - filtered.length };
}

/**
 * Returns the mean of an array of numbers, or 0 for an empty array.
 * @param {number[]} values
 * @returns {number}
 */
export function mean(values) {
    if (!values.length) return 0;
    return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/**
 * Convenience: IQR-filter then average.
 * @param {number[]} values
 * @returns {{ avg: number, count: number, removed: number }}
 */
export function filteredAvg(values) {
    const { filtered, removed } = iqrFilter(values);
    return {
        avg: mean(filtered),
        count: filtered.length,
        removed,
    };
}
