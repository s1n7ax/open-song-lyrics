/**
 * Removes duplicate songs from the corpus's `lyrics.json`.
 *
 * Songs with the same Sinhala title (see `titleKey`) and the same artists are one match. Within a
 * match, copies whose lyrics are the same song form a set of duplicates; copies with different
 * lyrics all stay. From each set the most complete copy stays (ADR 0003), takes the fields it has
 * empty from the removed copies, and the others are removed. Only the removed songs' blocks and the
 * filled fields' lines of the file change.
 */

import { createHash } from 'node:crypto';
import { lyricWords, titleKey } from './text.js';

/**
 * @typedef {object} Song
 * @property {number} track_id
 * @property {string} track_name_en
 * @property {string} track_name_si
 * @property {string | null} [track_rating]
 * @property {string | null} album_name_en
 * @property {string | null} album_name_si
 * @property {string} artist_name_en
 * @property {string} artist_name_si
 * @property {{ name_si: string, name_en: string }[]} artists
 * @property {string | null} artist_rating
 * @property {string[][]} lyrics
 */

/**
 * @typedef {object} Pick
 * @property {string} title the set's Sinhala title, as one of its copies writes it
 * @property {string[]} artists the Sinhala names of the set's artists
 * @property {string} keep the id (see `songId`) of the copy that stays
 * @property {string} reason why that copy is the most complete, in a sentence
 */

/**
 * @typedef {object} Copy
 * @property {number} index the song's position in the input file
 * @property {Song} song
 * @property {string} id see `songId`
 * @property {Set<string>} words the lyrics' counted words
 * @property {number} score the share of the set's counted words this copy has, 0–1
 * @property {number} filled how many of the song's fields are filled in
 */

/**
 * @typedef {object} DuplicateSet
 * @property {string} key the match's key: title key and sorted artist names
 * @property {Copy} kept
 * @property {Copy[]} removed most complete first
 * @property {'same' | 'clear' | 'pick'} how `same`: the copies have the same counted words;
 *   `clear`: the kept copy scores at least `CLEAR_LEAD` more; `pick`: a reviewed pick decides
 * @property {string} reason
 * @property {Fill[]} fills the fields the kept song took from removed copies
 */

/**
 * @typedef {object} Fill
 * @property {string[]} fields the fields, which always move together
 * @property {Copy} from
 */

/**
 * @typedef {object} DifferentMatch
 * @property {string} key
 * @property {Copy[][]} groups copies whose lyrics are the same song, each group a different song
 * @property {number} overlap the highest share of known words two groups share
 */

/** A pick that does not fit the data, or a close set with no pick. The message says which. */
export class PickError extends Error {
	/** @param {string[]} problems */
	constructor(problems) {
		super(`The picks do not fit the data:\n- ${problems.join('\n- ')}`);
		this.name = 'PickError';
		this.problems = problems;
	}
}

/** A word is real Sinhala, not garbled text, when at least this many corpus songs use it. */
export const KNOWN_IN = 3;
/** Copies sharing less than this share of their known words are different songs. */
export const SAME_SONG = 0.4;
/** A copy that scores at least this much more than every other copy wins without a pick. */
export const CLEAR_LEAD = 0.05;
/** Fields that are filled from a removed copy together, so values that belong together stay. */
export const FIELD_GROUPS = [
	['album_name_en', 'album_name_si'],
	['track_rating', 'artist_rating']
];

/** @param {unknown} value */
const isEmpty = (value) => value === undefined || value === null || value === '';

/**
 * A short id for a song, made from its lyrics, so a pick names one copy even when copies share
 * their `track_id` and English title.
 *
 * @param {Song} song
 */
export function songId(song) {
	return createHash('sha256').update(JSON.stringify(song.lyrics)).digest('hex').slice(0, 8);
}

/**
 * The key two duplicates share, or undefined for a song credited to no artist.
 *
 * @param {Song} song
 */
export function matchKey(song) {
	if (song.artists.length === 0) return undefined;
	const names = song.artists.map((artist) => artist.name_si).sort();
	return `${titleKey(song.track_name_si)}|${names.join('+')}`;
}

/**
 * @param {Set<string>} a
 * @param {Set<string>} b
 * @returns {number} the share of the smaller set's words the other has
 */
export function overlap(a, b) {
	const [small, large] = a.size <= b.size ? [a, b] : [b, a];
	if (small.size === 0) return 0;
	let shared = 0;
	for (const word of small) if (large.has(word)) shared++;
	return shared / small.size;
}

/**
 * Splits a match into groups of copies with the same song's lyrics: two copies are the same song
 * when they share at least `SAME_SONG` of their known words, directly or through another copy.
 *
 * @param {Set<string>[]} known each copy's known words
 * @returns {number[][]} positions in `known`, grouped
 */
function sameSongGroups(known) {
	const parent = known.map((_, i) => i);
	/** @param {number} i @returns {number} */
	const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
	for (let a = 0; a < known.length; a++)
		for (let b = a + 1; b < known.length; b++)
			if (overlap(known[a], known[b]) >= SAME_SONG) parent[root(b)] = root(a);
	/** @type {Map<number, number[]>} */
	const groups = new Map();
	known.forEach((_, i) => groups.set(root(i), [...(groups.get(root(i)) ?? []), i]));
	return [...groups.values()];
}

/** @param {Song} song */
function filledFields(song) {
	return Object.values(song).filter((value) => !isEmpty(value)).length;
}

/** @param {number} score */
const points = (score) => Math.round(score * 1000) / 10;

/**
 * Finds every match in the corpus and decides each set of duplicates.
 *
 * @param {Song[]} songs
 * @param {Pick[]} picks
 * @returns {{ sets: DuplicateSet[], different: DifferentMatch[], unusedPicks: Pick[] }}
 */
export function findDuplicates(songs, picks) {
	const songWords = songs.map((song) => lyricWords(song.lyrics));
	/** @type {Map<string, number>} */
	const songsUsing = new Map();
	for (const set of songWords)
		for (const word of set) songsUsing.set(word, (songsUsing.get(word) ?? 0) + 1);
	/** @param {string} word */
	const isKnown = (word) => (songsUsing.get(word) ?? 0) >= KNOWN_IN;

	/** @type {Map<string, number[]>} */
	const matches = new Map();
	songs.forEach((song, i) => {
		const key = matchKey(song);
		if (key !== undefined) matches.set(key, [...(matches.get(key) ?? []), i]);
	});

	/** @type {Map<string, Pick[]>} */
	const picksByKey = new Map();
	/** @type {string[]} */
	const problems = [];
	for (const pick of picks) {
		const key = matchKey(
			/** @type {Song} */ ({
				track_name_si: pick.title,
				artists: pick.artists.map((name_si) => ({ name_si, name_en: '' }))
			})
		);
		if (key === undefined) problems.push(`the pick for "${pick.title}" names no artist`);
		else picksByKey.set(key, [...(picksByKey.get(key) ?? []), pick]);
	}
	/** @type {Set<Pick>} */
	const usedPicks = new Set();

	/** @type {DuplicateSet[]} */
	const sets = [];
	/** @type {DifferentMatch[]} */
	const different = [];
	for (const [key, indexes] of matches) {
		if (indexes.length < 2) continue;
		const known = indexes.map((i) => new Set([...songWords[i]].filter(isKnown)));
		const groups = sameSongGroups(known).map((group) => group.map((g) => indexes[g]));
		if (groups.length > 1) {
			let most = 0;
			for (let a = 0; a < known.length; a++)
				for (let b = a + 1; b < known.length; b++)
					most = Math.max(most, overlap(known[a], known[b]));
			different.push({
				key,
				groups: groups.map((group) =>
					group.map((index) => ({
						index,
						song: songs[index],
						id: songId(songs[index]),
						words: songWords[index],
						score: 0,
						filled: filledFields(songs[index])
					}))
				),
				overlap: most
			});
		}
		for (const group of groups) {
			if (group.length < 2) continue;
			// A match can hold several sets; a pick decides the set that holds the copy it names.
			const candidates = picksByKey.get(key) ?? [];
			const ids = new Set(group.map((index) => songId(songs[index])));
			const inSet = candidates.filter((pick) => ids.has(pick.keep));
			if (inSet.length > 1)
				problems.push(`"${songs[group[0]].track_name_si}" has ${inSet.length} picks for one set`);
			const pick = inSet[0] ?? (groups.length === 1 ? candidates[0] : undefined);
			const set = decideSet(key, group, songs, songWords, isKnown, pick, problems);
			if (pick) usedPicks.add(pick);
			sets.push(set);
		}
	}
	if (problems.length > 0) throw new PickError(problems);
	return { sets, different, unusedPicks: picks.filter((pick) => !usedPicks.has(pick)) };
}

/**
 * Scores the copies of one set, picks the one that stays and the fields it takes.
 *
 * @param {string} key
 * @param {number[]} indexes the copies' positions in the file
 * @param {Song[]} songs
 * @param {Set<string>[]} songWords
 * @param {(word: string) => boolean} isKnown
 * @param {Pick | undefined} pick
 * @param {string[]} problems collects picks that do not fit
 * @returns {DuplicateSet}
 */
function decideSet(key, indexes, songs, songWords, isKnown, pick, problems) {
	// A word counts when it is real Sinhala, or when another copy has it too: garbled text that
	// only one copy has adds nothing.
	const counted = indexes.map(
		(i) =>
			new Set(
				[...songWords[i]].filter(
					(word) => isKnown(word) || indexes.some((j) => j !== i && songWords[j].has(word))
				)
			)
	);
	const all = new Set(counted.flatMap((set) => [...set]));
	/** @type {Copy[]} */
	const copies = indexes.map((index, i) => ({
		index,
		song: songs[index],
		id: songId(songs[index]),
		words: counted[i],
		score: all.size === 0 ? 1 : counted[i].size / all.size,
		filled: filledFields(songs[index])
	}));
	const ranked = [...copies].sort(
		(a, b) => b.score - a.score || b.filled - a.filled || a.index - b.index
	);
	const [best, second] = ranked;
	const same = copies.every((copy) => copy.words.size === all.size);
	const name = `"${best.song.track_name_si}" (${best.song.artist_name_si})`;

	/** @type {Copy} */
	let kept = best;
	/** @type {DuplicateSet['how']} */
	let how;
	let reason;
	if (pick) {
		// Copies with the same lyrics share an id; the best ranked of them stays.
		const chosen = ranked.find((copy) => copy.id === pick.keep);
		if (!chosen) problems.push(`the pick for ${name} names no copy of the set`);
		kept = chosen ?? best;
		how = 'pick';
		reason = pick.reason;
	} else if (same) {
		how = 'same';
		reason =
			best.filled > second.filled
				? 'Same lyrics; this copy has the most fields filled in.'
				: 'Same lyrics; this copy comes first in the file.';
	} else if (points(best.score) - points(second.score) >= points(CLEAR_LEAD)) {
		how = 'clear';
		reason = `Has ${points(best.score)}% of the set's lyrics, ${Math.round((points(best.score) - points(second.score)) * 10) / 10} points more than any other copy.`;
	} else {
		problems.push(
			`${name} has no clearly most complete copy (${ranked.map((copy) => `${copy.id} ${points(copy.score)}%`).join(', ')}); add a pick`
		);
		how = 'pick';
		reason = '';
	}

	const removed = ranked.filter((copy) => copy !== kept);
	/** @type {Fill[]} */
	const fills = [];
	for (const fields of FIELD_GROUPS) {
		if (!fields.every((field) => isEmpty(kept.song[/** @type {keyof Song} */ (field)]))) continue;
		const from = removed.find((copy) =>
			fields.every((field) => !isEmpty(copy.song[/** @type {keyof Song} */ (field)]))
		);
		if (from) fills.push({ fields, from });
	}
	return { key, kept, removed, how, reason, fills };
}

const SONG_START = /^\s*\{\s*$/u;
const SONG_END = /^\s*\},?\s*$/u;

/**
 * Removes the duplicates from a whole `lyrics.json` and fills the kept songs' empty fields.
 *
 * The removed songs' blocks go and the filled fields' lines are rewritten; every other line of the
 * file stays as it is, so a diff shows only the removal.
 *
 * @param {string} text the file's text
 * @param {Pick[]} picks
 * @returns {{ text: string, songs: Song[], sets: DuplicateSet[], different: DifferentMatch[],
 *   unusedPicks: Pick[] }}
 */
export function dedupCorpus(text, picks) {
	/** @type {Song[]} */
	const songs = JSON.parse(text);
	const { sets, different, unusedPicks } = findDuplicates(songs, picks);
	const removed = new Set(sets.flatMap((set) => set.removed.map((copy) => copy.index)));
	/** @type {Map<number, Fill[]>} */
	const fillsOf = new Map(sets.map((set) => [set.kept.index, set.fills]));

	const lines = text.split('\n');
	/** @type {string[]} */
	const out = [];
	let index = -1;
	let depth = 0;
	/** @type {string[]} */
	let block = [];
	for (const line of lines) {
		if (depth === 0) {
			if (SONG_START.test(line) && out.length > 0) {
				depth = 1;
				index++;
				block = [line];
				continue;
			}
			out.push(line);
			continue;
		}
		block.push(line);
		if (SONG_END.test(line) && /^\s*/u.exec(line)?.[0] === /^\s*/u.exec(block[0])?.[0]) {
			depth = 0;
			if (removed.has(index)) {
				// The last song of the file has no comma after it, so the song before it loses its.
				if (!line.trimEnd().endsWith(',')) {
					const last = out.length - 1;
					out[last] = out[last].replace(/,(\s*)$/u, '$1');
				}
				continue;
			}
			const fills = fillsOf.get(index);
			out.push(...(fills && fills.length > 0 ? fillBlock(block, fills) : block));
		}
	}
	if (index !== songs.length - 1)
		throw new Error(`found ${index + 1} song blocks for ${songs.length} songs`);

	const result = out.join('\n');
	checkResult(songs, JSON.parse(result), removed, fillsOf);
	return { text: result, songs, sets, different, unusedPicks };
}

/**
 * Rewrites the lines of the fields a kept song takes. A field the song lacks is added before
 * `artist_rating`, which every song has.
 *
 * @param {string[]} block the song's lines, braces included
 * @param {Fill[]} fills
 */
function fillBlock(block, fills) {
	const lines = [...block];
	for (const { fields, from } of fills)
		for (const field of fields) {
			const value = JSON.stringify(from.song[/** @type {keyof Song} */ (field)]);
			const at = lines.findIndex((line) => line.trimStart().startsWith(`"${field}":`));
			if (at !== -1) {
				lines[at] = lines[at].replace(
					/^(\s*"[^"]+": ).*?(,?)$/u,
					(_, start, comma) => `${start}${value}${comma}`
				);
				continue;
			}
			const before = lines.findIndex((line) => line.trimStart().startsWith('"artist_rating":'));
			if (before === -1) throw new Error(`a song has no "artist_rating" line to add "${field}" by`);
			const indent = /^\s*/u.exec(lines[before])?.[0] ?? '';
			lines.splice(before, 0, `${indent}"${field}": ${value},`);
		}
	return lines;
}

/**
 * Proves the rewritten file holds every song but the removed ones, unchanged except for the
 * filled fields.
 *
 * @param {Song[]} before
 * @param {Song[]} after
 * @param {Set<number>} removed
 * @param {Map<number, Fill[]>} fillsOf
 */
function checkResult(before, after, removed, fillsOf) {
	const kept = before.map((song, index) => ({ song, index })).filter((s) => !removed.has(s.index));
	if (after.length !== kept.length)
		throw new Error(`the file has ${after.length} songs instead of ${kept.length}`);
	kept.forEach(({ song, index }, i) => {
		/** @type {Record<string, unknown>} */
		const expected = { ...song };
		for (const { fields, from } of fillsOf.get(index) ?? [])
			for (const field of fields) expected[field] = from.song[/** @type {keyof Song} */ (field)];
		const result = /** @type {Record<string, unknown>} */ (after[i]);
		const keys = Object.keys(expected).sort();
		if (JSON.stringify(Object.keys(result).sort()) !== JSON.stringify(keys))
			throw new Error(`track ${song.track_id}: the song's keys changed`);
		for (const key of keys)
			if (JSON.stringify(result[key]) !== JSON.stringify(expected[key]))
				throw new Error(`track ${song.track_id}: "${key}" is not as expected`);
	});
}
