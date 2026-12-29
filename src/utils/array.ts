/** Splits an array into chunks of `size` items; the last chunk may be shorter. */
export function chunkArray<T>(array: T[], size: number): T[][] {
    if (size < 1) {
        throw new RangeError('Chunk size must be at least 1');
    }
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
        chunks.push(array.slice(i, i + size));
    }
    return chunks;
}

/** Groups items by the key that `getKey` returns, keeping their order within each group. */
export function groupBy<T, K>(array: T[], getKey: (item: T) => K): Map<K, T[]> {
    const groups = new Map<K, T[]>();
    for (const item of array) {
        const key = getKey(item);
        const group = groups.get(key);
        if (group) {
            group.push(item);
        } else {
            groups.set(key, [item]);
        }
    }
    return groups;
}
