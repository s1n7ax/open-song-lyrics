/**
 * Checks the fixed `static/lyrics.json`, the committed plan and `FIXES.md` against the acceptance
 * criteria of the web-checked fix.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { overlap } from '../song-dedup/dedup.js';
import { words } from '../song-dedup/text.js';
import { isCopy, SHORT_COPY, songId } from './plan.js';

const here = dirname(fileURLToPath(import.meta.url));
/** @param {string} path */
const read = (path) => readFileSync(join(here, path), 'utf8');

/** @type {import('../song-dedup/dedup.js').Song[]} */
const after = JSON.parse(read('../../static/lyrics.json'));
/** @type {Omit<import('./plan.js').SongPlan, 'left'>[]} */
const plans = JSON.parse(read('lists/plan.json'));
const report = read('FIXES.md');
const kept = plans.filter((plan) => plan.status !== 'removed');

describe('the fix plan', () => {
	it('covers the 5,031 songs the file had, and FIXES.md counts them', () => {
		expect(plans).toHaveLength(5031);
		const total = Number(/\| \*\*Total before the fix\*\* \| \*\*(\d+)\*\* \|/u.exec(report)?.[1]);
		expect(total).toBe(5031);
		const count = (/** @type {string} */ label) =>
			Number(new RegExp(`\\| ${label}[^|]* \\| (\\d+) \\|`, 'u').exec(report)?.[1]);
		expect(
			count('Changed') +
				count('Removed') +
				count('Copies left') +
				count('Not found') +
				count('Skipped') +
				count('Found online')
		).toBe(5031);
		expect(count('Skipped')).toBe(37);
	});

	it('names a source page for every changed or removed song, and lists it in FIXES.md', () => {
		for (const plan of plans.filter((p) => p.status === 'changed' || p.status === 'removed')) {
			expect(plan.sources.length, `song ${plan.index + 1}`).toBeGreaterThan(0);
			expect(plan.sources.every((url) => url.startsWith('https://'))).toBe(true);
			expect(report).toContain(`\`${plan.id}\``);
		}
		for (const plan of plans)
			for (const change of plan.changes) expect(change.sources.length).toBeGreaterThan(0);
	});

	it('lists every song not found online and every unresolved copy in FIXES.md', () => {
		for (const plan of plans.filter((p) => p.status === 'not-found' || p.status === 'unresolved'))
			expect(report).toContain(`\`${plan.id}\``);
	});
});

describe('the titles corrected by reading', () => {
	it('are all in the plan, so none is stale', () => {
		/** @type {import('./plan.js').ReadTitle[]} */
		const titles = JSON.parse(read('lists/titles.json'));
		for (const { id, from, to } of titles)
			expect(
				plans.find((p) => p.id === id && p.status === 'changed')?.changes,
				`title ${from}`
			).toContainEqual(expect.objectContaining({ what: 'title_si', from, to }));
	});
});

describe('the fixed lyrics.json', () => {
	it('has every song the plan keeps, in order, and leaves every unchanged song as it was', () => {
		expect(after).toHaveLength(kept.length);
		kept.forEach((plan, i) => {
			if (plan.status !== 'changed')
				expect(songId(after[i]), `song ${plan.index + 1}`).toBe(plan.id);
			else if (plan.changes.length === 0)
				expect(songId(after[i]), `song ${plan.index + 1}`).not.toBe(plan.id);
		});
	});

	it('has no two copies of one song, except the unresolved ones', () => {
		const unresolved = new Set(plans.filter((p) => p.status === 'unresolved').map((p) => p.id));
		const ids = after.map(songId);
		const songWords = after.map((song) => new Set(song.lyrics.flat().flatMap(words)));
		/** @type {Map<string, number>} */
		const using = new Map();
		for (const set of songWords)
			for (const word of set) using.set(word, (using.get(word) ?? 0) + 1);
		const known = songWords.map((set) => new Set([...set].filter((w) => (using.get(w) ?? 0) >= 2)));
		/** @type {Map<string, number[]>} */
		const byWord = new Map();
		known.forEach((set, i) => {
			if (after[i].artists.length === 0) return;
			for (const word of set)
				if ((using.get(word) ?? 0) <= 40) byWord.set(word, [...(byWord.get(word) ?? []), i]);
		});
		/** @type {string[]} */
		const copies = [];
		/** @type {string[]} */
		const within = [];
		for (let i = 0; i < after.length; i++) {
			if (after[i].artists.length === 0 || unresolved.has(ids[i])) continue;
			const seen = new Set();
			for (const word of known[i])
				for (const j of byWord.get(word) ?? [])
					if (j > i && !seen.has(j) && !unresolved.has(ids[j])) {
						seen.add(j);
						const pair = `${after[i].track_name_si} = ${after[j].track_name_si}`;
						if (isCopy(known[i], known[j])) copies.push(pair);
						else if (overlap(known[i], known[j]) >= SHORT_COPY) within.push(pair);
					}
		}
		expect(copies).toEqual([]);
		// The only song that holds another whole is a medley of two songs, which all stay.
		expect(within).toEqual(['කුල ගෙදරින් = අඩව්ව කන්දේ ලන්දේ (යක ච්රෙව්)']);
	});

	it('resolves the round-1 examples', () => {
		const tharuka = after.filter((song) => song.lyrics.flat()[0]?.startsWith('තාරුකා නිවා දුර ඈත'));
		expect(tharuka.map((song) => song.artist_name_en)).toEqual(['Ajith Bandara']);
		const rae = after.filter((song) =>
			song.lyrics.flat().some((line) => line.startsWith('රෑ පැල් රකින කුරහන්'))
		);
		expect(rae.map((song) => [song.track_name_si, song.artist_name_en])).toEqual([
			['රෑ පැල් රකින', 'Abeywardana Balasuriya']
		]);
		expect(after.some((song) => song.track_name_si === 'රා පල රකින')).toBe(false);
		expect(after.some((song) => song.track_name_en === 're pel rakina')).toBe(false);
	});
});
