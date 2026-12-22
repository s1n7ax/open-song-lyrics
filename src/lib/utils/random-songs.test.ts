import { describe, expect, it } from 'vitest';
import { hasLyrics, pickRandomSongs } from './random-songs';

const song = (id: number, lyrics: string[][] = [[`line ${id}`]]) => ({ id, lyrics });

/** A seeded random (mulberry32), so a failure can be replayed. */
const seeded = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe('hasLyrics', () => {
	it('is false for empty or blank lyrics', () => {
		expect(hasLyrics(song(0, []))).toBe(false);
		expect(hasLyrics(song(0, [[]]))).toBe(false);
		expect(hasLyrics(song(0, [[''], ['  ', '\n']]))).toBe(false);
	});
	it('is true when any line has text', () => {
		expect(hasLyrics(song(0, [[''], ['', 'a']]))).toBe(true);
	});
});

describe('pickRandomSongs', () => {
	const noLyrics = [song(-1, []), song(-2, [['', ' ']])];
	const songs = [...noLyrics, ...Array.from({ length: 30 }, (_, i) => song(i))];

	it('returns 10 distinct songs and never a song without lyrics', () => {
		for (let seed = 0; seed < 500; seed++) {
			const picked = pickRandomSongs(songs, 10, new Set(), seeded(seed));
			expect(picked).toHaveLength(10);
			expect(new Set(picked).size).toBe(10);
			for (const s of picked) expect(noLyrics).not.toContain(s);
		}
	});

	it('gives every song with lyrics a fair chance', () => {
		const counts = new Map<number, number>();
		const random = seeded(1);
		const draws = 3000;
		for (let i = 0; i < draws; i++) {
			for (const s of pickRandomSongs(songs, 10, new Set(), random)) {
				counts.set(s.id, (counts.get(s.id) ?? 0) + 1);
			}
		}
		expect(counts.size).toBe(30);
		// Each song is expected in 10 of 30 draws: 1,000 of 3,000.
		for (const count of counts.values()) expect(count).toBeGreaterThan(850);
		for (const count of counts.values()) expect(count).toBeLessThan(1150);
	});

	it('leaves out the excluded songs', () => {
		const shown = new Set(pickRandomSongs(songs, 10, new Set(), seeded(2)));
		for (let seed = 0; seed < 100; seed++) {
			for (const s of pickRandomSongs(songs, 10, shown, seeded(seed))) {
				expect(shown.has(s)).toBe(false);
			}
		}
	});

	it('ignores the exclusion when too few songs would be left', () => {
		const few = songs.slice(0, 2 + 12);
		const shown = new Set(few.slice(2, 12));
		expect(pickRandomSongs(few, 10, shown, seeded(3))).toHaveLength(10);
	});

	it('returns every song with lyrics when there are fewer than asked for', () => {
		const few = [...noLyrics, song(1), song(2)];
		const picked = pickRandomSongs(few, 10);
		expect(new Set(picked)).toEqual(new Set(few.slice(2)));
	});

	it('does not change the songs it was given', () => {
		const copy = [...songs];
		pickRandomSongs(songs, 10);
		expect(songs).toEqual(copy);
	});
});
