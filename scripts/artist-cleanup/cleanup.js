/**
 * Cleans the artist fields of the corpus's `lyrics.json`.
 *
 * Every Sinhala artist credit is split into names, each name is mapped through the merge list
 * to its chosen spelling, and the English credit is written from the artist list. Each song also
 * gets an `artists` list with every artist on it, one entry per artist. Nothing is guessed: a
 * name that is not on the lists stops the run.
 */

import { joinCredit, normalizeName, splitCredit } from './credit.js';

/**
 * @typedef {object} Artist
 * @property {string} si the chosen Sinhala spelling
 * @property {string} en the chosen English spelling
 * @property {'act' | 'none'} [kind] `act` for singers who count as one artist; `none` for credits
 *   that name no artist, such as `Unknown`
 * @property {'en' | 'si'} [written] which spelling the cleanup's author wrote because the corpus
 *   had none
 */

/**
 * @typedef {object} Lists
 * @property {Artist[]} artists every artist, with one Sinhala and one English spelling
 * @property {Record<string, string>} merges a spelling found in the corpus → the chosen Sinhala
 *   spelling, or a credit of chosen spellings when one entry hides several artists
 */

/**
 * @typedef {object} Song
 * @property {number} track_id
 * @property {string} artist_name_si
 * @property {string | null} artist_name_en
 * @property {{ name_si: string, name_en: string }[]} [artists]
 */

/**
 * @typedef {object} CleanSong
 * @property {string} si the cleaned Sinhala credit
 * @property {string} en the cleaned English credit
 * @property {{ name_si: string, name_en: string }[]} artists
 * @property {string[]} names the chosen Sinhala spelling of every name in the credit
 * @property {string[]} found the names as the corpus spelled them, before merging
 */

/** A list entry or a corpus entry the lists cannot handle. The message says which. */
export class ListError extends Error {
	/** @param {string[]} problems */
	constructor(problems) {
		super(`The artist lists do not fit the data:\n- ${problems.join('\n- ')}`);
		this.name = 'ListError';
		this.problems = problems;
	}
}

/** Cleans credits with a fixed set of lists. */
export class Cleaner {
	/** @param {Lists} lists */
	constructor(lists) {
		/** @type {Map<string, Artist>} */
		this.bySi = new Map();
		/** @type {Map<string, Artist>} */
		const byEn = new Map();
		/** @type {string[]} */
		const problems = [];
		for (const artist of lists.artists) {
			if (this.bySi.has(artist.si)) problems.push(`"${artist.si}" is listed twice`);
			if (byEn.has(artist.en))
				problems.push(
					`"${artist.en}" is the English name of both "${byEn.get(artist.en)?.si}" and "${artist.si}"`
				);
			if (normalizeName(artist.si) !== artist.si || normalizeName(artist.en) !== artist.en)
				problems.push(`"${artist.si}" / "${artist.en}" has extra spaces or is not in NFC form`);
			this.bySi.set(artist.si, artist);
			byEn.set(artist.en, artist);
		}

		this.merges = new Map(Object.entries(lists.merges));
		/** Names with a separator in them that still name one artist, such as an act. */
		this.unsplittable = [
			...lists.artists.map((artist) => artist.si),
			...[...this.merges].filter(([, to]) => this.bySi.has(to)).map(([from]) => from)
		].filter((name) => splitCredit(name).names.length > 1);

		for (const artist of lists.artists) {
			const { names } = splitCredit(artist.si, this.unsplittable);
			if (names.length !== 1 || names[0] !== artist.si)
				problems.push(`"${artist.si}" does not split back into itself`);
		}
		for (const [from, to] of this.merges) {
			if (this.bySi.has(from)) problems.push(`"${from}" is both a chosen spelling and a variant`);
			if (normalizeName(from) !== from) problems.push(`variant "${from}" is not in normal form`);
			const target = splitCredit(to, this.unsplittable).names;
			for (const name of target)
				if (!this.bySi.has(name))
					problems.push(`"${from}" merges into "${name}", which is not an artist`);
		}
		if (problems.length > 0) throw new ListError(problems);
	}

	/**
	 * Cleans one Sinhala credit.
	 *
	 * @param {string} credit the song's `artist_name_si`
	 * @returns {CleanSong}
	 */
	clean(credit) {
		const split = splitCredit(credit, this.unsplittable);
		/** @type {string[]} */
		const names = [];
		/** @type {import('./credit.js').SeparatorKind[]} */
		const separators = [];
		/** @type {string[]} */
		const found = [];
		split.names.forEach((name, i) => {
			if (i > 0) separators.push(split.separators[i - 1]);
			const merged = splitCredit(this.merges.get(name) ?? name, this.unsplittable);
			for (const [j, chosen] of merged.names.entries()) {
				if (j > 0) separators.push(merged.separators[j - 1]);
				names.push(chosen);
				found.push(name);
			}
		});

		const missing = names.filter((name) => !this.bySi.has(name));
		if (missing.length > 0)
			throw new ListError(missing.map((name) => `"${name}" (in "${credit}") is not on the lists`));

		const artists = /** @type {Artist[]} */ (names.map((name) => this.bySi.get(name)));
		const listed = [...new Set(artists)].filter((artist) => artist.kind !== 'none');
		return {
			si: joinCredit(names, separators, 'si'),
			en: joinCredit(
				artists.map((artist) => artist.en),
				separators,
				'en'
			),
			artists: listed.map((artist) => ({ name_si: artist.si, name_en: artist.en })),
			names,
			found
		};
	}
}

const SI_LINE = /^(\s*)"artist_name_si": (.*?)(,?)$/u;
const EN_LINE = /^(\s*)"artist_name_en": (.*?)(,?)$/u;
const ARTISTS_START = /^\s*"artists": \[/u;

/**
 * Writes an `artists` list in the corpus's layout: one artist per line.
 *
 * @param {string} indent the indent of the song's keys
 * @param {{ name_si: string, name_en: string }[]} artists
 */
function artistsLines(indent, artists) {
	if (artists.length === 0) return [`${indent}"artists": [],`];
	const inner = indent + (indent.includes('\t') ? '\t' : '  ');
	return [
		`${indent}"artists": [`,
		...artists.map(
			(artist, i) =>
				`${inner}{ "name_si": ${JSON.stringify(artist.name_si)}, "name_en": ${JSON.stringify(artist.name_en)} }${i < artists.length - 1 ? ',' : ''}`
		),
		`${indent}],`
	];
}

/**
 * Cleans the artist fields of a whole `lyrics.json`.
 *
 * Only the artist lines of the file change, so the file keeps its own layout and a diff of it
 * shows only artist changes.
 *
 * @param {string} text the file's text
 * @param {Lists} lists
 * @returns {{ text: string, songs: Song[], cleaned: CleanSong[] }} the cleaned text, the songs
 *   as they were, and what each song's artists became
 */
export function cleanCorpus(text, lists) {
	const cleaner = new Cleaner(lists);
	/** @type {Song[]} */
	const songs = JSON.parse(text);
	/** @type {string[]} */
	const problems = [];
	const cleaned = songs.map((song) => {
		try {
			return cleaner.clean(song.artist_name_si);
		} catch (error) {
			if (!(error instanceof ListError)) throw error;
			problems.push(...error.problems);
			return undefined;
		}
	});
	if (problems.length > 0) throw new ListError([...new Set(problems)]);
	const clean = /** @type {CleanSong[]} */ (cleaned);

	const lines = text.split('\n');
	/** @type {string[]} */
	const out = [];
	let siIndex = 0;
	let enIndex = 0;
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		if (ARTISTS_START.test(line)) {
			// An earlier run's list: drop it, it is written again after `artist_name_si`.
			if (!line.trimEnd().endsWith('],'))
				while (i < lines.length && !/^\s*\],?$/u.test(lines[i])) i++;
			continue;
		}
		const en = EN_LINE.exec(line);
		if (en) {
			const song = songs[enIndex];
			if (JSON.stringify(JSON.parse(en[2])) !== JSON.stringify(song.artist_name_en))
				throw new Error(`line ${i + 1} is not the English artist of track ${song.track_id}`);
			out.push(`${en[1]}"artist_name_en": ${JSON.stringify(clean[enIndex].en)}${en[3]}`);
			enIndex++;
			continue;
		}
		const si = SI_LINE.exec(line);
		if (si) {
			const song = songs[siIndex];
			if (JSON.parse(si[2]) !== song.artist_name_si)
				throw new Error(`line ${i + 1} is not the Sinhala artist of track ${song.track_id}`);
			if (si[3] !== ',')
				throw new Error(`line ${i + 1}: "artist_name_si" must not be the last key of a song`);
			out.push(`${si[1]}"artist_name_si": ${JSON.stringify(clean[siIndex].si)},`);
			out.push(...artistsLines(si[1], clean[siIndex].artists));
			siIndex++;
			continue;
		}
		out.push(line);
	}
	if (siIndex !== songs.length || enIndex !== songs.length)
		throw new Error(
			`found ${siIndex} Sinhala and ${enIndex} English artist lines for ${songs.length} songs`
		);

	const result = out.join('\n');
	checkOnlyArtistsChanged(songs, JSON.parse(result), clean);
	return { text: result, songs, cleaned: clean };
}

const ARTIST_KEYS = new Set(['artist_name_si', 'artist_name_en', 'artists']);

/**
 * Proves the rewritten file holds the same songs with only the artist fields changed.
 *
 * @param {Song[]} before
 * @param {Song[]} after
 * @param {CleanSong[]} clean
 */
function checkOnlyArtistsChanged(before, after, clean) {
	if (after.length !== before.length)
		throw new Error(`the file has ${after.length} songs instead of ${before.length}`);
	before.forEach((song, i) => {
		const result = /** @type {Record<string, unknown>} */ (after[i]);
		const original = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (song));
		const keys = Object.keys(original).filter((key) => !ARTIST_KEYS.has(key));
		const resultKeys = Object.keys(result).filter((key) => !ARTIST_KEYS.has(key));
		if (JSON.stringify(keys) !== JSON.stringify(resultKeys))
			throw new Error(`track ${song.track_id}: the song's keys changed`);
		for (const key of keys)
			if (JSON.stringify(result[key]) !== JSON.stringify(original[key]))
				throw new Error(`track ${song.track_id}: "${key}" changed`);
		if (
			result.artist_name_si !== clean[i].si ||
			result.artist_name_en !== clean[i].en ||
			JSON.stringify(result.artists) !== JSON.stringify(clean[i].artists)
		)
			throw new Error(`track ${song.track_id}: the artist fields were not written as cleaned`);
	});
}

/**
 * Finds list entries that no song used, so a stale entry is reported instead of skipped
 * silently. On an already-cleaned file every merge entry is unused, which is expected.
 *
 * @param {Lists} lists
 * @param {CleanSong[]} cleaned
 * @returns {{ merges: string[], artists: string[] }} the unused variants and chosen spellings
 */
export function unusedEntries(lists, cleaned) {
	const found = new Set(cleaned.flatMap((song) => song.found));
	const named = new Set(cleaned.flatMap((song) => song.names));
	return {
		merges: Object.keys(lists.merges).filter((variant) => !found.has(variant)),
		artists: lists.artists.map((artist) => artist.si).filter((si) => !named.has(si))
	};
}
