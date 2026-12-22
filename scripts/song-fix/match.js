/**
 * Matches corpus songs to lyrics source pages by their lyrics, with the artist as a check, and
 * lines up a song's lines and words with a page's, so typos can be told from different wording.
 */

import { fold, words } from '../song-dedup/text.js';

/** @typedef {import('./sources.js').SourcePage} SourcePage */
/** @typedef {import('../song-dedup/dedup.js').Song} Song */

/** A page is a source for a song when they share at least this share of their distinct words. */
export const SAME_SONG = 0.4;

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
 * Folds a romanised (Singlish) name or title so spelling variants compare equal:
 * `Abeywardhana Balasooriya` and `Abeywardana Balasuriya` give the same key.
 *
 * @param {string} text
 */
export function romanKey(text) {
	return text
		.toLowerCase()
		.normalize('NFD')
		.replace(/[^a-z]/g, '')
		.replace(/w/g, 'v')
		.replace(/(?<=[bcdgjkptsv])h/g, '')
		.replace(/ee|ie/g, 'i')
		.replace(/oo|ou/g, 'u')
		.replace(/ae|aa/g, 'a')
		.replace(/y/g, 'i')
		.replace(/z/g, 's')
		.replace(/(.)\1+/g, '$1');
}

/**
 * The name parts of an artist's name that identify them, folded: initials and titles are dropped,
 * so `W. D. Amaradeva` gives `amaradeva` and `අසංක ප්‍රියමන්ත පීරිස්` gives three parts.
 *
 * @param {string} name
 * @returns {string[]}
 */
export function nameParts(name) {
	const sinhala = /[\u0D80-\u0DFF]/u.test(name);
	return name
		.replace(/[.]/g, ' ')
		.split(/\s+/)
		.map((part) => (sinhala ? fold(part).replace(/[^\p{L}\p{M}]/gu, '') : romanKey(part)))
		.filter((part) => [...part].length >= 3 && !/^(mr|mrs|miss|dr|rev|mahatha|මහත)$/u.test(part));
}

/** @param {string} a @param {string} b */
const samePart = (a, b) => a === b || (Math.min(a.length, b.length) >= 5 && distance(a, b) <= 1);

/**
 * Whether two artist names name the same person: one name's parts are all in the other's, so
 * `Amaradeva` is `W. D. Amaradeva` and `Asanka Priyamantha` is `Asanka Priyamantha Peiris`.
 *
 * @param {string} a
 * @param {string} b
 */
export function sameArtist(a, b) {
	const x = nameParts(a);
	const y = nameParts(b);
	if (x.length === 0 || y.length === 0) return false;
	const [small, large] = x.length <= y.length ? [x, y] : [y, x];
	return small.every((part) => large.some((other) => samePart(part, other)));
}

/**
 * The page's credited artists, one name each: credits like `A & B`, `A with B`, `A/B` and
 * sinhalasongbook's `Sinhala | English` are split.
 *
 * @param {string[]} credited
 */
export function creditedNames(credited) {
	return credited
		.flatMap((name) =>
			name.split(/\s*(?:,|&|\/|\||\band\b|\bwith\b|\bft\.?|\bfeat\.?|සමඟ|සහ)\s*/iu)
		)
		.map((name) => name.trim())
		.filter(Boolean);
}

/**
 * How many of a song's artists a page credits. Pages write artists in English (lankawebsites) or
 * as `Sinhala | English` (sinhalasongbook); both are compared loosely (see `sameArtist`).
 *
 * @param {{ name_si: string, name_en: string }[]} artists
 * @param {string[]} credited the page's artists
 */
export function creditedCount(artists, credited) {
	const names = creditedNames(credited);
	return artists.filter((artist) =>
		names.some((name) => sameArtist(artist.name_si, name) || sameArtist(artist.name_en, name))
	).length;
}

/**
 * Whether a page credits one of a song's artists.
 *
 * @param {{ name_si: string, name_en: string }[]} artists
 * @param {string[]} credited the page's artists
 */
export function creditsArtist(artists, credited) {
	return creditedCount(artists, credited) > 0;
}

/**
 * An index of source pages by their distinct folded words, for finding a song's pages quickly.
 *
 * @param {SourcePage[]} pages
 */
export function indexPages(pages) {
	const pageWords = pages.map((page) => new Set(page.lines.flatMap(words)));
	/** @type {Map<string, number[]>} */
	const byWord = new Map();
	pageWords.forEach((set, i) => {
		for (const word of set) {
			const list = byWord.get(word);
			if (list) list.push(i);
			else byWord.set(word, [i]);
		}
	});
	return { pages, pageWords, byWord };
}

/**
 * The source pages whose lyrics are the song's: they share at least `SAME_SONG` of their
 * distinct words, best match first.
 *
 * @param {Set<string>} songWords
 * @param {ReturnType<typeof indexPages>} index
 * @returns {{ page: SourcePage, overlap: number }[]}
 */
export function findPages(songWords, index) {
	/** @type {Map<number, number>} */
	const shared = new Map();
	for (const word of songWords) {
		const list = index.byWord.get(word);
		// Very common words say nothing about which song this is.
		if (!list || list.length > 400) continue;
		for (const i of list) shared.set(i, (shared.get(i) ?? 0) + 1);
	}
	/** @type {{ page: SourcePage, overlap: number }[]} */
	const found = [];
	for (const [i, count] of shared) {
		const small = Math.min(songWords.size, index.pageWords[i].size);
		if (small < 8 || count / small < SAME_SONG * 0.8) continue;
		const share = overlap(songWords, index.pageWords[i]);
		if (share >= SAME_SONG) found.push({ page: index.pages[i], overlap: share });
	}
	return found.sort((a, b) => b.overlap - a.overlap);
}

/**
 * Levenshtein distance between two strings, by code point.
 *
 * @param {string} a
 * @param {string} b
 */
export function distance(a, b) {
	const x = [...a];
	const y = [...b];
	let row = Array.from({ length: y.length + 1 }, (_, j) => j);
	for (let i = 1; i <= x.length; i++) {
		const next = [i];
		for (let j = 1; j <= y.length; j++)
			next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
		row = next;
	}
	return row[y.length];
}

/** Splits a line into its words, keeping the text between them so the line can be rebuilt. */
export const WORD = /[\u0D80-\u0DFF\u200C\u200D]+/gu;

/**
 * How alike two lines are: the share of the shorter line's folded words the other has.
 *
 * @param {string} a
 * @param {string} b
 */
export function lineLikeness(a, b) {
	return overlap(new Set(words(a)), new Set(words(b)));
}

/**
 * Whether one word looks like a typo of the other: the same once spelling variants are folded,
 * or a small edit apart (one letter, or two in a long word).
 *
 * @param {string} ours
 * @param {string} theirs
 */
export function isTypoOf(ours, theirs) {
	if (ours === theirs) return false;
	const a = ours.replace(/[\u200C\u200D]/g, '');
	const b = theirs.replace(/[\u200C\u200D]/g, '');
	if (a === b) return true; // a missing or extra joiner
	if (fold(a) === fold(b)) return true;
	const length = Math.max([...a].length, [...b].length);
	const d = distance(a, b);
	return d <= 1 ? length >= 2 : d === 2 && length >= 6 && distance(fold(a), fold(b)) <= 1;
}

/**
 * @typedef {object} WordFix
 * @property {string} from our text: one word, or two run-together/split words
 * @property {string} to the source's text
 * @property {'typo' | 'join' | 'split' | 'wording'} kind `wording` differences are reported only
 */

/**
 * Lines up the words of our line with the source line's, and lists where they differ.
 *
 * @param {string} ours
 * @param {string} theirs
 * @returns {WordFix[]}
 */
export function diffLine(ours, theirs) {
	const a = ours.match(WORD) ?? [];
	const b = theirs.match(WORD) ?? [];
	// Alignment by dynamic programming: equal or typo-like words pair up cheaply.
	const cost = (/** @type {string} */ x, /** @type {string} */ y) =>
		x === y ? 0 : isTypoOf(x, y) ? 0.5 : fold(x) === fold(y) ? 0.5 : 1.6;
	const n = a.length;
	const m = b.length;
	/** @type {number[][]} */
	const dp = Array.from({ length: n + 1 }, (_, i) =>
		Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
	);
	for (let i = 1; i <= n; i++)
		for (let j = 1; j <= m; j++) {
			let best = Math.min(
				dp[i - 1][j] + 1,
				dp[i][j - 1] + 1,
				dp[i - 1][j - 1] + cost(a[i - 1], b[j - 1])
			);
			if (j >= 2 && a[i - 1] === b[j - 2] + b[j - 1]) best = Math.min(best, dp[i - 1][j - 2] + 0.5);
			if (i >= 2 && a[i - 2] + a[i - 1] === b[j - 1]) best = Math.min(best, dp[i - 2][j - 1] + 0.5);
			dp[i][j] = best;
		}
	/** @type {WordFix[]} */
	const fixes = [];
	let i = n;
	let j = m;
	while (i > 0 && j > 0) {
		if (j >= 2 && a[i - 1] === b[j - 2] + b[j - 1] && dp[i][j] === dp[i - 1][j - 2] + 0.5) {
			fixes.push({ from: a[i - 1], to: `${b[j - 2]} ${b[j - 1]}`, kind: 'split' });
			i -= 1;
			j -= 2;
		} else if (i >= 2 && a[i - 2] + a[i - 1] === b[j - 1] && dp[i][j] === dp[i - 2][j - 1] + 0.5) {
			fixes.push({ from: `${a[i - 2]} ${a[i - 1]}`, to: b[j - 1], kind: 'join' });
			i -= 2;
			j -= 1;
		} else if (dp[i][j] === dp[i - 1][j - 1] + cost(a[i - 1], b[j - 1])) {
			if (a[i - 1] !== b[j - 1])
				fixes.push({
					from: a[i - 1],
					to: b[j - 1],
					kind: isTypoOf(a[i - 1], b[j - 1]) ? 'typo' : 'wording'
				});
			i--;
			j--;
		} else if (dp[i][j] === dp[i - 1][j] + 1) i--;
		else j--;
	}
	return fixes.reverse();
}

/**
 * Pairs each of our lines with the source line it is a transcription of, when one is alike enough.
 *
 * @param {string[]} ours our lines, flattened
 * @param {string[]} theirs the source's lines (section breaks dropped)
 * @returns {(number | -1)[]} for each of our lines, the index of its source line, or -1
 */
export function pairLines(ours, theirs) {
	return ours.map((line) => {
		let best = -1;
		let score = 0.5;
		theirs.forEach((other, k) => {
			const like = lineLikeness(line, other);
			if (like > score) {
				score = like;
				best = k;
			}
		});
		return best;
	});
}
