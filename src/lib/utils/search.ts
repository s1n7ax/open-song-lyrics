/**
 * Singlish-tolerant song search.
 *
 * Every searched text (English title, Sinhala title, artist, lyrics) and the
 * query are reduced to one spelling-free *key* (see ADR 0003), so `wisithuru`,
 * `visithuru` and `විසිතුරු` all become `visituru`. Keys are then compared by
 * approximate substring matching, which forgives a small typo on longer
 * queries.
 *
 * Key alphabet: lowercase a–z, digits, single spaces, and `E`. A Latin `e` is
 * ambiguous in Singlish: it may stand for එ (folded with `i`) or for ඇ (folded
 * with `a`), so it becomes `E`, which matches both `a` and `i`.
 */

/** The song fields search reads. `Song` satisfies it. */
export interface SearchableSong {
	track_name_en: string;
	track_name_si: string;
	artist_name_en: string;
	artist_name_si: string;
	lyrics: string[][];
}

const ZWJ = 0x200d;
const ZWNJ = 0x200c;
const HAL = 0x0dca;
const SPACE = 32;
const NEWLINE = 10;
const UPPER_E = 69;

/**
 * Sinhala letters as rough Latin. Vowels are written already folded: the e
 * sounds (එ, ෙ) as `i`, the æ sounds (ඇ, ැ) as `a`, the o sounds as `u`, so
 * they never meet the ambiguous Latin `e`.
 */
const CONSONANTS: Record<number, string> = {
	0x0d9a: 'k', // ක
	0x0d9b: 'k', // ඛ
	0x0d9c: 'g', // ග
	0x0d9d: 'g', // ඝ
	0x0d9e: 'ng', // ඞ
	0x0d9f: 'ng', // ඟ
	0x0da0: 'c', // ච
	0x0da1: 'c', // ඡ
	0x0da2: 'j', // ජ
	0x0da3: 'j', // ඣ
	0x0da4: 'ny', // ඤ
	0x0da5: 'gn', // ඥ
	0x0da6: 'nj', // ඦ
	0x0da7: 't', // ට
	0x0da8: 't', // ඨ
	0x0da9: 'd', // ඩ
	0x0daa: 'd', // ඪ
	0x0dab: 'n', // ණ
	0x0dac: 'nd', // ඬ
	0x0dad: 't', // ත
	0x0dae: 't', // ථ
	0x0daf: 'd', // ද
	0x0db0: 'd', // ධ
	0x0db1: 'n', // න
	0x0db3: 'nd', // ඳ
	0x0db4: 'p', // ප
	0x0db5: 'p', // ඵ
	0x0db6: 'b', // බ
	0x0db7: 'b', // භ
	0x0db8: 'm', // ම
	0x0db9: 'mb', // ඹ
	0x0dba: 'y', // ය
	0x0dbb: 'r', // ර
	0x0dbd: 'l', // ල
	0x0dc0: 'v', // ව
	0x0dc1: 's', // ශ
	0x0dc2: 's', // ෂ
	0x0dc3: 's', // ස
	0x0dc4: 'h', // හ
	0x0dc5: 'l', // ළ
	0x0dc6: 'p' // ෆ
};

const INDEPENDENT_VOWELS: Record<number, string> = {
	0x0d85: 'a', // අ
	0x0d86: 'aa', // ආ
	0x0d87: 'a', // ඇ
	0x0d88: 'aa', // ඈ
	0x0d89: 'i', // ඉ
	0x0d8a: 'ii', // ඊ
	0x0d8b: 'u', // උ
	0x0d8c: 'uu', // ඌ
	0x0d8d: 'ri', // ඍ
	0x0d8e: 'ruu', // ඎ
	0x0d8f: 'li', // ඏ
	0x0d90: 'lii', // ඐ
	0x0d91: 'i', // එ
	0x0d92: 'ii', // ඒ
	0x0d93: 'ai', // ඓ
	0x0d94: 'u', // ඔ
	0x0d95: 'uu', // ඕ
	0x0d96: 'au', // ඖ
	0x0d82: 'n', // ං
	0x0d83: 'h' // ඃ
};

const VOWEL_SIGNS: Record<number, string> = {
	0x0dcf: 'aa', // ා
	0x0dd0: 'a', // ැ
	0x0dd1: 'aa', // ෑ
	0x0dd2: 'i', // ි
	0x0dd3: 'ii', // ී
	0x0dd4: 'u', // ු
	0x0dd6: 'uu', // ූ
	0x0dd8: 'ru', // ෘ
	0x0df2: 'ruu', // ෲ
	0x0ddf: 'lu', // ෟ
	0x0df3: 'luu', // ෳ
	0x0dd9: 'i', // ෙ
	0x0dda: 'ii', // ේ
	0x0ddb: 'ai', // ෛ
	0x0ddc: 'u', // ො
	0x0ddd: 'uu', // ෝ
	0x0dde: 'au' // ෞ
};

const SINHALA_START = 0x0d80;
const SINHALA_END = 0x0dff;

/** A Sinhala table as byte strings indexed by `code - SINHALA_START`. */
const toTable = (map: Record<number, string>): (Uint8Array | undefined)[] => {
	const table: (Uint8Array | undefined)[] = [];
	for (const [code, latin] of Object.entries(map)) {
		table[Number(code) - SINHALA_START] = Uint8Array.from(latin, (ch) => ch.charCodeAt(0));
	}
	return table;
};

const CONSONANT_TABLE = toTable(CONSONANTS);
const VOWEL_SIGN_TABLE = toTable(VOWEL_SIGNS);
const VOWEL_TABLE = toTable({ ...VOWEL_SIGNS, ...INDEPENDENT_VOWELS });

/** Lowercase Latin letters and digits as themselves, `w`→`v`, `z`→`j`, `f`→`p`; 0 for the rest. */
const LATIN = new Uint8Array(128);
for (let c = 48; c <= 57; c++) LATIN[c] = c;
for (let c = 97; c <= 122; c++) LATIN[c] = LATIN[c - 32] = c;
LATIN[119] = LATIN[87] = 118; // w → v
LATIN[122] = LATIN[90] = 106; // z → j
LATIN[102] = LATIN[70] = 112; // f → p

/** `t d s c b k g p` — consonants whose `h` spelling is dropped (`th` = `t`). */
const ASPIRATED = new Uint8Array(128);
for (const ch of 'tdscbkgp') ASPIRATED[ch.charCodeAt(0)] = 1;
/** `d g b` — a nasal before them is dropped (`nd` = `d`, `mb` = `b`). */
const AFTER_NASAL = new Uint8Array(128);
for (const ch of 'dgb') AFTER_NASAL[ch.charCodeAt(0)] = 1;

const H = 104;
const N = 110;
const M = 109;
const A = 97;
const I = 105;
const LOWER_E = 101;
const O = 111;
const U = 117;

/** Scratch space for {@link toKey}, reused across calls. */
let buffer = new Uint8Array(1024);

/**
 * Writes `text` into {@link buffer} as lowercase Latin: Sinhala transliterated,
 * `w`→`v`, `z`→`j`, `f`→`p`, any other character one space, ends trimmed.
 * Returns the length written.
 */
const transliterate = (text: string): number => {
	// No character writes more than 3 bytes (`ruu`); a consonant and its sign 5 for 2.
	if (buffer.length < text.length * 3) buffer = new Uint8Array(text.length * 3);
	const out = buffer;
	let n = 0;
	const write = (bytes: Uint8Array) => {
		for (let k = 0; k < bytes.length; k++) out[n++] = bytes[k];
	};

	for (let i = 0; i < text.length; i++) {
		const c = text.charCodeAt(i);
		if (c < 128) {
			const latin = LATIN[c];
			if (latin !== 0) out[n++] = latin;
			else if (n > 0 && out[n - 1] !== SPACE) out[n++] = SPACE;
		} else if (c >= SINHALA_START && c <= SINHALA_END) {
			const consonant = CONSONANT_TABLE[c - SINHALA_START];
			if (consonant !== undefined) {
				write(consonant);
				const next = text.charCodeAt(i + 1);
				const sign =
					next >= SINHALA_START && next <= SINHALA_END
						? VOWEL_SIGN_TABLE[next - SINHALA_START]
						: undefined;
				if (sign !== undefined) {
					write(sign);
					i++;
				} else if (next === HAL) {
					i++;
				} else {
					out[n++] = A; // inherent `a`
				}
			} else {
				// A stray hal or an unassigned code point adds nothing.
				const vowel = VOWEL_TABLE[c - SINHALA_START];
				if (vowel !== undefined) write(vowel);
			}
		} else if (c !== ZWJ && c !== ZWNJ && n > 0 && out[n - 1] !== SPACE) {
			out[n++] = SPACE;
		}
	}
	if (n > 0 && out[n - 1] === SPACE) n--;
	return n;
};

/**
 * Folds the first `length` bytes of {@link buffer} in place, in two passes:
 * `th`→`t` (and `dh`, `sh`, …) with doubled letters collapsed; then `nd`→`d`
 * (and `ng`, `mb`), `ae`→`a`, a lone `e`→`E`, `o`→`u`, doubled letters
 * collapsed again. Returns the new length.
 */
const fold = (length: number): number => {
	const b = buffer;
	let w = 0;
	let prev = 0;
	for (let i = 0; i < length; i++) {
		const c = b[i];
		const aspirate = c === H && ASPIRATED[prev] === 1;
		prev = c;
		if (aspirate || (w > 0 && b[w - 1] === c)) continue;
		b[w++] = c;
	}

	length = w;
	w = 0;
	prev = 0;
	for (let i = 0; i < length; i++) {
		const read = b[i];
		const before = prev;
		prev = read;
		if ((read === N || read === M) && i + 1 < length && AFTER_NASAL[b[i + 1]] === 1) continue;
		let c = read;
		if (read === LOWER_E) {
			if (before === A) continue;
			c = UPPER_E;
		} else if (read === O) {
			c = U;
		}
		if (w > 0 && b[w - 1] === c) continue;
		b[w++] = c;
	}
	return w;
};

const CHUNK = 4096;

const decode = (length: number): string => {
	let s = '';
	for (let i = 0; i < length; i += CHUNK) {
		s += String.fromCharCode.apply(
			null,
			buffer.subarray(i, Math.min(i + CHUNK, length)) as unknown as number[]
		);
	}
	return s;
};

/** Reduces Singlish, Sinhala script or English text to its search key. */
export const toKey = (text: string): string => decode(fold(transliterate(text)));

/** Whether a key character in the query matches one in the text. */
const compatible = (q: number, t: number) =>
	q === t || (q === UPPER_E && (t === A || t === I)) || (t === UPPER_E && (q === A || q === I));

/** How many typos a query key forgives: one from 5 letters, two from 10. */
const allowedTypos = (queryKey: string): number => {
	const letters = queryKey.replaceAll(' ', '').length;
	if (letters >= 10) return 2;
	if (letters >= 5) return 1;
	return 0;
};

const MAX_BITS = 32;

export interface Matcher {
	key: string;
	typos: number;
	/** Per text char code (< 128), the query positions it matches. */
	peq: Int32Array;
}

export const createMatcher = (queryKey: string): Matcher => {
	const peq = new Int32Array(128);
	if (queryKey.length <= MAX_BITS) {
		for (let t = 0; t < 128; t++) {
			let mask = 0;
			for (let p = 0; p < queryKey.length; p++) {
				if (compatible(queryKey.charCodeAt(p), t)) mask |= 1 << p;
			}
			peq[t] = mask;
		}
	}
	return {
		key: queryKey,
		// Bit-parallel matching handles at most 32 key characters; longer
		// queries match exactly.
		typos: queryKey.length <= MAX_BITS ? allowedTypos(queryKey) : 0,
		peq
	};
};

export interface Match {
	/** Typos needed: 0 for an exact match. */
	distance: number;
	/** Index in the text of the last character of the first best match. */
	end: number;
	/** Whether some best match starts at the start of the text. */
	atStart: boolean;
	/** Whether some best match starts at the start of a word. */
	atWordStart: boolean;
}

const isWordStart = (text: string, start: number) =>
	start === 0 || text.charCodeAt(start - 1) === SPACE || text.charCodeAt(start - 1) === NEWLINE;

/**
 * Whether the query key matches text starting exactly at `start` (and ending
 * anywhere before the next newline) with at most `limit` edits, counted as in
 * {@link findMatch}.
 */
const matchesFrom = (text: string, start: number, query: string, limit: number): boolean => {
	const m = query.length;
	// rows[i] is the distance between the first i query characters and the text read so far.
	let before = new Int32Array(m + 1);
	let prev = Int32Array.from({ length: m + 1 }, (_, i) => i);
	let row = new Int32Array(m + 1);
	if (prev[m] <= limit) return true;
	const end = Math.min(text.length, start + m + limit);
	for (let j = start; j < end; j++) {
		const t = text.charCodeAt(j);
		if (t === NEWLINE) break;
		row[0] = j - start + 1;
		for (let i = 1; i <= m; i++) {
			const q = query.charCodeAt(i - 1);
			let d = Math.min(prev[i] + 1, row[i - 1] + 1, prev[i - 1] + (compatible(q, t) ? 0 : 1));
			if (
				i > 1 &&
				j > start &&
				compatible(q, text.charCodeAt(j - 1)) &&
				compatible(query.charCodeAt(i - 2), t)
			) {
				d = Math.min(d, before[i - 2] + 1);
			}
			row[i] = d;
		}
		if (row[m] <= limit) return true;
		[before, prev, row] = [prev, row, before];
	}
	return false;
};

const exactLong = (text: string, matcher: Matcher, stopOnExact: boolean): Match | null => {
	const q = matcher.key;
	let result: Match | null = null;
	for (let s = 0; s + q.length <= text.length; s++) {
		let p = 0;
		while (p < q.length && compatible(q.charCodeAt(p), text.charCodeAt(s + p))) p++;
		if (p < q.length) continue;
		if (!result)
			result = { distance: 0, end: s + q.length - 1, atStart: false, atWordStart: false };
		if (s === 0) result.atStart = true;
		if (isWordStart(text, s)) result.atWordStart = true;
		if (stopOnExact || result.atWordStart) break;
	}
	return result;
};

/**
 * Finds the query key in a text key, forgiving up to `matcher.typos` edits
 * (a missing, extra, wrong, or two swapped letters each count as one).
 * Matches never span a newline, so lyrics lines are matched one by one.
 *
 * Uses Hyyrö's bit-parallel algorithm for the optimal-string-alignment
 * distance, run in search mode.
 *
 * @param stopOnExact return at the first exact match instead of looking for
 *   one at the start of a word, and leave `atStart` and `atWordStart` unset
 *   for a match that needs typos.
 */
export const findMatch = (text: string, matcher: Matcher, stopOnExact = false): Match | null => {
	const m = matcher.key.length;
	if (m === 0) return null;
	if (m > MAX_BITS) return exactLong(text, matcher, stopOnExact);

	const { peq, typos } = matcher;
	const all = m === MAX_BITS ? -1 : (1 << m) - 1;
	const high = 1 << (m - 1);
	let vp = all;
	let vn = 0;
	let d0 = 0;
	let pmPrev = 0;
	let score = m;
	let result: Match | null = null;

	for (let j = 0; j < text.length; j++) {
		const c = text.charCodeAt(j);
		if (c === NEWLINE) {
			vp = all;
			vn = 0;
			d0 = 0;
			pmPrev = 0;
			score = m;
			continue;
		}
		const pm = c < 128 ? peq[c] : 0;
		const tr = ((~d0 & pm) << 1) & pmPrev;
		d0 = ((((pm & vp) + vp) | 0) ^ vp) | pm | vn | tr;
		const hp = vn | ~(d0 | vp);
		const hn = d0 & vp;
		if (hp & high) score++;
		else if (hn & high) score--;
		const x = hp << 1;
		vn = x & d0;
		vp = (hn << 1) | ~(x | d0);
		pmPrev = pm;

		if (score > typos) continue;
		if (!result || score < result.distance) {
			result = { distance: score, end: j, atStart: false, atWordStart: false };
		}
		if (score === 0) {
			const start = j - m + 1;
			if (start === 0) result.atStart = true;
			if (isWordStart(text, start)) result.atWordStart = true;
			// No later match can start earlier or at a word start that matters more.
			if (stopOnExact || result.atWordStart) break;
		}
	}
	if (result && result.distance > 0 && !stopOnExact) placeTypoMatch(text, matcher.key, result);
	return result;
};

/**
 * Sets where a match that needs typos can start: the search above only sees
 * where a match ends, and with typos that does not tell where it starts.
 */
const placeTypoMatch = (text: string, query: string, match: Match) => {
	for (let start = 0; start < text.length; start++) {
		if (!isWordStart(text, start) || !matchesFrom(text, start, query, match.distance)) continue;
		match.atWordStart = true;
		if (start === 0) match.atStart = true;
		return;
	}
};

/** The keys of the fields a title result can match. */
export interface TitleKeys {
	titles: string[];
	artists: string[];
}

export const buildTitleKeys = (song: SearchableSong): TitleKeys => ({
	titles: [toKey(song.track_name_en ?? ''), toKey(song.track_name_si ?? '')],
	artists: [toKey(song.artist_name_en ?? ''), toKey(song.artist_name_si ?? '')]
});

/** The song's lyric lines, in order, as one array. */
export const lyricLines = (song: SearchableSong): string[] => (song.lyrics ?? []).flat();

/** All lyric lines' keys, one per line, joined by newlines. */
export const buildLyricsKey = (song: SearchableSong): string =>
	lyricLines(song).map(toKey).join('\n');

export interface LyricsHit {
	/** Index of the song in the searched list. */
	index: number;
	/** Index of the matching line in {@link lyricLines}. */
	line: number;
}

export interface SearchResults {
	/** Songs matched by a title or an artist, best first. */
	title: number[];
	/** Songs matched only by their lyrics, best first. */
	lyrics: LyricsHit[];
}

/** Lower is better: typos first, then where in the title the query sits. */
const titleRank = (keys: TitleKeys, matcher: Matcher): number | null => {
	let best = Infinity;
	for (const title of keys.titles) {
		const match = findMatch(title, matcher);
		if (!match) continue;
		const place = match.atStart ? 0 : match.atWordStart ? 1 : 2;
		best = Math.min(best, match.distance * 4 + place);
	}
	for (const artist of keys.artists) {
		const match = findMatch(artist, matcher, true);
		if (match) best = Math.min(best, match.distance * 4 + 3);
	}
	return best === Infinity ? null : best;
};

const lineOf = (lyricsKey: string, end: number): number => {
	let line = 0;
	for (let i = lyricsKey.indexOf('\n'); i !== -1 && i < end; i = lyricsKey.indexOf('\n', i + 1)) {
		line++;
	}
	return line;
};

/**
 * Searches songs by their precomputed keys. A song is listed once: in the
 * title results when its title or artist matches, otherwise in the lyrics
 * results when its lyrics match. Ties keep the songs' order.
 *
 * @param lyricsKeys per song, or `null` while the lyrics keys are not built;
 *   the lyrics results are then empty.
 */
export const searchKeys = (
	query: string,
	titleKeys: TitleKeys[],
	lyricsKeys: string[] | null
): SearchResults => {
	const queryKey = toKey(query);
	if (queryKey === '') return { title: [], lyrics: [] };
	const matcher = createMatcher(queryKey);

	const titleHits: { index: number; rank: number }[] = [];
	const lyricsHits: { index: number; line: number; distance: number }[] = [];

	for (let index = 0; index < titleKeys.length; index++) {
		const rank = titleRank(titleKeys[index], matcher);
		if (rank !== null) {
			titleHits.push({ index, rank });
			continue;
		}
		if (!lyricsKeys) continue;
		const lyricsKey = lyricsKeys[index];
		const match = findMatch(lyricsKey, matcher, true);
		if (match) {
			lyricsHits.push({ index, line: lineOf(lyricsKey, match.end), distance: match.distance });
		}
	}

	titleHits.sort((a, b) => a.rank - b.rank || a.index - b.index);
	lyricsHits.sort((a, b) => a.distance - b.distance || a.index - b.index);
	return {
		title: titleHits.map((h) => h.index),
		lyrics: lyricsHits.map(({ index, line }) => ({ index, line }))
	};
};

/** Searches songs directly, building every key first. For tests and small lists. */
export const searchSongs = (query: string, songs: SearchableSong[]): SearchResults =>
	searchKeys(query, songs.map(buildTitleKeys), songs.map(buildLyricsKey));
