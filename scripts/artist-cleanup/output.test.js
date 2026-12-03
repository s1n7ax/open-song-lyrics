/**
 * Checks the committed cleaned `lyrics.json` against the acceptance criteria that can be judged
 * from the file and the lists alone. That every other field is unchanged is checked by
 * `cleanCorpus` itself each time it runs on the corpus.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Cleaner, cleanCorpus } from './cleanup.js';
import { splitCredit } from './credit.js';

const here = dirname(fileURLToPath(import.meta.url));
/** @param {string} path */
const read = (path) => readFileSync(join(here, path), 'utf8');

/** @type {import('./cleanup.js').Lists} */
const lists = {
	artists: JSON.parse(read('lists/artists.json')),
	merges: JSON.parse(read('lists/merges.json'))
};
const text = read('out/lyrics.json');
/** @type {(import('./cleanup.js').Song & { artists: { name_si: string, name_en: string }[] })[]} */
const songs = JSON.parse(text);
const cleaner = new Cleaner(lists);
const credits = songs.map((song) => splitCredit(song.artist_name_si, cleaner.unsplittable).names);

describe('the cleaned lyrics.json', () => {
	it('has every song of the corpus', () => {
		expect(songs).toHaveLength(5238);
	});

	it('does not change when cleaned again', () => {
		expect(cleanCorpus(text, lists).text).toBe(text);
	});

	it('uses no variant spelling from the merge list', () => {
		const variants = new Set(Object.keys(lists.merges));
		const used = [
			...credits.flat(),
			...songs.flatMap((song) => song.artists.map((artist) => artist.name_si))
		].filter((name) => variants.has(name));
		expect(used).toEqual([]);
	});

	it('gives each Sinhala name exactly one English name, and the other way round', () => {
		/** @type {Map<string, Set<string>>} */
		const enOf = new Map();
		/** @type {Map<string, Set<string>>} */
		const siOf = new Map();
		/** @param {string} si @param {string} en */
		const pair = (si, en) => {
			enOf.set(si, (enOf.get(si) ?? new Set()).add(en));
			siOf.set(en, (siOf.get(en) ?? new Set()).add(si));
		};
		for (const song of songs) {
			pair(song.artist_name_si, /** @type {string} */ (song.artist_name_en));
			for (const artist of song.artists) pair(artist.name_si, artist.name_en);
		}
		expect([...enOf].filter(([, en]) => en.size > 1)).toEqual([]);
		expect([...siOf].filter(([, si]) => si.size > 1)).toEqual([]);
	});

	it('has an English artist name on every song', () => {
		expect(
			songs.filter((song) => typeof song.artist_name_en !== 'string' || !song.artist_name_en.trim())
		).toEqual([]);
	});

	it('lists every artist of a combined credit separately, except acts and non-artists', () => {
		const kind = new Map(lists.artists.map((artist) => [artist.si, artist.kind]));
		const wrong = songs.filter((song, i) => {
			const expected = [...new Set(credits[i])].filter((name) => kind.get(name) !== 'none');
			return (
				JSON.stringify(song.artists.map((artist) => artist.name_si)) !== JSON.stringify(expected)
			);
		});
		expect(wrong).toEqual([]);

		const duet = songs.find((song) => song.artist_name_si === 'අජිත් බණ්ඩාර සහ ශිහාන් මිහිරංග');
		expect(duet?.artists.map((artist) => artist.name_en)).toEqual([
			'Ajith Bandara',
			'Shihan Mihiranga'
		]);
		// The corpus wrote these duets as `Tharindu n Mithila` and `Sangeeth n Arosh`.
		const byTrack = (/** @type {string} */ track) =>
			songs.find((song) => song.track_name_en === track)?.artists.map((artist) => artist.name_en);
		expect(byTrack('Oba Danne Na')).toEqual(['Tharindu', 'Mithila']);
		expect(byTrack('Hithu Manapeta')).toEqual(['Milinda Sandaruwan', 'Sangeeth', 'Arosh']);
		const act = songs.filter((song) => song.artist_name_si.includes('භාතිය සහ සන්තුෂ්'));
		expect(act.length).toBeGreaterThan(50);
		for (const song of act)
			expect(song.artists).toContainEqual({
				name_si: 'භාතිය සහ සන්තුෂ්',
				name_en: 'Bathiya & Santhush'
			});
	});

	it('lists no artist for songs credited to Unknown', () => {
		const unknown = songs.filter((song) => song.artist_name_si === 'Unknown');
		expect(unknown.length).toBeGreaterThanOrEqual(16);
		for (const song of unknown) expect(song.artists).toEqual([]);
	});
});
