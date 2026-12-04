/**
 * Checks the committed de-duplicated `lyrics.json` and `DUPLICATES.md` against the acceptance
 * criteria, starting from the artist-cleaned file they were made from.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { dedupCorpus, findDuplicates, matchKey } from './dedup.js';
import { writeReport } from './report.js';

const here = dirname(fileURLToPath(import.meta.url));
/** @param {string} path */
const read = (path) => readFileSync(join(here, path), 'utf8');

const input = read('../artist-cleanup/out/lyrics.json');
const output = read('out/lyrics.json');
const table = read('DUPLICATES.md');
/** @type {import('./dedup.js').Pick[]} */
const picks = JSON.parse(read('lists/picks.json'));
const result = dedupCorpus(input, picks);
/** @type {import('./dedup.js').Song[]} */
const before = JSON.parse(input);
/** @type {import('./dedup.js').Song[]} */
const after = JSON.parse(output);

/**
 * The text of each song in a file, as written, without the comma after it.
 *
 * @param {string} text
 */
function songBlocks(text) {
	return text
		.replace(/^\[\n/u, '')
		.replace(/\n\]\n?$/u, '')
		.split(/(?<=^ {2}\}),\n/mu);
}

const removed = new Set(result.sets.flatMap((set) => set.removed.map((copy) => copy.index)));
const keptIndexes = before.map((_, index) => index).filter((index) => !removed.has(index));

describe('the de-duplicated lyrics.json', () => {
	it('is what the script makes from the artist-cleaned file', () => {
		expect(output).toBe(result.text);
	});

	it('has no two songs with the same title and artists, except the different songs listed', () => {
		const again = findDuplicates(after, picks);
		expect(again.sets).toEqual([]);
		expect(again.different.map((match) => match.key)).toEqual(
			result.different.map((match) => match.key)
		);
		/** @type {Map<string, number>} */
		const seen = new Map();
		for (const song of after) {
			const key = matchKey(song);
			if (key) seen.set(key, (seen.get(key) ?? 0) + 1);
		}
		const listed = new Set(result.different.map((match) => match.key));
		expect([...seen].filter(([key, n]) => n > 1 && !listed.has(key))).toEqual([]);
	});

	it('has every song but the removed ones, and every kept song with its own track_id', () => {
		expect(removed.size).toBe(207);
		expect(after).toHaveLength(before.length - removed.size);
		for (const set of result.sets) {
			const at = keptIndexes.indexOf(set.kept.index);
			expect(after[at].track_id).toBe(set.kept.song.track_id);
			expect(after[at].lyrics).toEqual(set.kept.song.lyrics);
		}
	});

	it('leaves every song that is in no set byte for byte unchanged', () => {
		const inBlocks = songBlocks(input);
		const outBlocks = songBlocks(output);
		expect(inBlocks).toHaveLength(before.length);
		expect(outBlocks).toHaveLength(after.length);
		const kept = new Set(result.sets.map((set) => set.kept.index));
		const changed = keptIndexes.filter(
			(index, i) => !kept.has(index) && inBlocks[index] !== outBlocks[i]
		);
		expect(changed).toEqual([]);
	});

	it('changes only the filled fields of a kept song, and takes both album names from one copy', () => {
		for (const set of result.sets) {
			const song = /** @type {Record<string, unknown>} */ (
				after[keptIndexes.indexOf(set.kept.index)]
			);
			/** @type {Record<string, unknown>} */
			const expected = { ...set.kept.song };
			for (const fill of set.fills)
				for (const field of fill.fields)
					expected[field] = fill.from.song[/** @type {keyof typeof fill.from.song} */ (field)];
			expect(song).toEqual(expected);
		}
		const empty = (/** @type {unknown} */ value) => value === null || value === '';
		expect(after.filter((song) => empty(song.album_name_en) !== empty(song.album_name_si))).toEqual(
			[]
		);
	});

	it('keeps the copy with the most distinct lyrics wherever the score decides', () => {
		for (const set of result.sets.filter((s) => s.how === 'clear'))
			for (const copy of set.removed) expect(set.kept.score).toBeGreaterThan(copy.score);
		const pinsara = result.sets.find((set) =>
			[set.kept, ...set.removed].some((copy) => copy.song.track_id === 1910)
		);
		expect(pinsara?.kept.song.track_id).toBe(412);
	});

	it('keeps the two different Amma songs by Sangeeth Wijesuriya', () => {
		const amma = after.filter(
			(song) => song.track_id === 630 || (song.track_id === 1328 && song.track_name_en === 'Amma')
		);
		expect(amma).toHaveLength(2);
	});

	it('does not change when de-duplicated again', () => {
		expect(dedupCorpus(output, picks).text).toBe(output);
	});

	it('uses every pick', () => {
		expect(result.unusedPicks).toEqual([]);
	});
});

describe('DUPLICATES.md', () => {
	it('is the table of this run: every set, kept and removed song, reason and filled field', () => {
		const source = /from (.*)\. Do not edit/u.exec(table)?.[1] ?? '';
		expect(table).toBe(
			writeReport({
				sets: result.sets,
				different: result.different,
				songs: before.length,
				source
			})
		);
		for (const set of result.sets)
			for (const copy of [set.kept, ...set.removed]) expect(table).toContain(`\`${copy.id}\``);
	});
});
