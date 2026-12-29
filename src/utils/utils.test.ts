import {describe, expect, it} from 'vitest';
import {chunkArray, groupBy} from './array.ts';
import {base64ToBytes, base64ToText, bytesToBase64, textToBase64} from './base64.ts';
import {seededRandom, shuffleWithSeed} from './RandomShuffler.ts';
import {CHILD_PALETTE, colorForName, initialOf} from './childColor.ts';

describe('array', () => {
    it('chunks an array, with a shorter last chunk', () => {
        expect(chunkArray([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
        expect(chunkArray([], 2)).toEqual([]);
    });

    it('rejects a chunk size that would never end', () => {
        expect(() => chunkArray([1], 0)).toThrow(RangeError);
    });

    it('groups by key and keeps the order', () => {
        const groups = groupBy([1, 2, 3, 4], n => n % 2 ? 'odd' : 'even');
        expect([...groups]).toEqual([['odd', [1, 3]], ['even', [2, 4]]]);
    });
});

describe('base64', () => {
    it('round-trips bytes', () => {
        const bytes = new Uint8Array([0, 1, 127, 128, 255]);
        expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
    });

    it('round-trips Hebrew and emoji', () => {
        expect(base64ToText(textToBase64('נועה 🐶'))).toBe('נועה 🐶');
    });

    it('reads text that older versions of the app encoded', () => {
        // btoa(unescape(encodeURIComponent('[{"name":"נועה"}]')))
        expect(base64ToText('W3sibmFtZSI6Iteg15XXoteUIn1d')).toBe('[{"name":"נועה"}]');
    });

    it('rejects invalid base64', () => {
        expect(() => base64ToBytes('%%%')).toThrow();
    });
});

describe('shuffleWithSeed', () => {
    const items = Array.from({length: 20}, (_, i) => i);

    it('keeps the order for seed 0', () => {
        expect(shuffleWithSeed(items, 0)).toEqual(items);
    });

    it('gives the same order for the same seed, and another for another seed', () => {
        expect(shuffleWithSeed(items, 3)).toEqual(shuffleWithSeed(items, 3));
        expect(shuffleWithSeed(items, 3)).not.toEqual(shuffleWithSeed(items, 4));
    });

    it('keeps every item and leaves the original alone', () => {
        const original = [...items];
        expect([...shuffleWithSeed(items, 7)].sort((a, b) => a - b)).toEqual(original);
        expect(items).toEqual(original);
    });

    it('draws numbers from 0 up to 1', () => {
        const random = seededRandom(42);
        for (let i = 0; i < 1000; i++) {
            const n = random();
            expect(n).toBeGreaterThanOrEqual(0);
            expect(n).toBeLessThan(1);
        }
    });
});

describe('childColor', () => {
    it('ignores spaces around the name', () => {
        expect(colorForName(' מיתר ')).toBe(colorForName('מיתר'));
        expect(CHILD_PALETTE).toContain(colorForName(''));
    });

    it('takes the first character, whole emoji included', () => {
        expect(initialOf(' מיתר')).toBe('מ');
        expect(initialOf('🐶dog')).toBe('🐶');
        expect(initialOf('  ')).toBe('');
    });
});
