/**
 * Plans the web-checked fix of the songs file (ADR 0007, ADR 0008): which songs are copies of one
 * song and which copy stays, which words, lines and titles are corrected, and with which source.
 * The plan is pure data: `apply.js` writes it into the file and `report.js` into `FIXES.md`.
 */

import { CLEAR_LEAD, KNOWN_IN, SAME_SONG, songId } from '../song-dedup/dedup.js';
import { replaceWord } from './apply.js';
import { fold, words } from '../song-dedup/text.js';
import {
	creditedCount,
	creditedNames,
	creditsArtist,
	sameArtist,
	diffLine,
	findPages,
	indexPages,
	lineLikeness,
	overlap,
	pairLines,
	romanKey,
	distance,
	WORD
} from './match.js';

export { songId };

/** @typedef {import('../song-dedup/dedup.js').Song} Song */
/** @typedef {import('./sources.js').SourcePage} SourcePage */

/**
 * @typedef {object} Change
 * @property {'word' | 'line' | 'title_si' | 'title_en'} what
 * @property {number} [line] the line, counted from 1 over the whole song, for word and line changes
 * @property {string} from our text before (empty for an added line)
 * @property {string} to the text after
 * @property {string} why which sources back it, in a few words
 * @property {string[]} sources the source pages' URLs
 */

/**
 * @typedef {object} Difference a difference from a source that was not changed
 * @property {number} line
 * @property {string} ours
 * @property {string} theirs
 * @property {string} why
 * @property {string} source
 */

/**
 * @typedef {object} SongPlan
 * @property {number} index the song's position in the file before the fix
 * @property {string} id the first 8 hex digits of the SHA-256 of its lyrics before the fix
 * @property {'skipped' | 'removed' | 'changed' | 'unresolved' | 'not-found' | 'ok'} status
 * @property {string[]} sources the source pages that hold the song
 * @property {Change[]} changes
 * @property {Difference[]} left differences from a source that were left as they are
 * @property {number} [keptIn] for a removed copy, the index of the song that stays
 * @property {number} [lyricsFrom] for a kept song, the copy its lyrics come from, when another
 * @property {string} [reason] why the song was removed or left unresolved
 * @property {number} [set] for a copy, the number of its set of copies, from 1
 */

/**
 * @typedef {object} Rejection a correction the rules make that was read and found wrong
 * @property {string} [id] the song's lyrics id; without one, the correction is wrong in every song
 * @property {string} from
 * @property {string} to
 * @property {string} reason
 */

/**
 * @typedef {object} ReadTitle a Sinhala title too garbled for the word rules, corrected by reading
 * @property {string} id the song's lyrics id
 * @property {string} from
 * @property {string} to
 * @property {string} reason what in the sources shows it
 */

/**
 * A song that is a small part of a larger one is a short copy of it when the larger one has at
 * least this share of its words; songs that only use the same common words share far less.
 */
export const SHORT_COPY = 0.7;

/** @param {Song} song */
const artistKey = (song) =>
	song.artists
		.map((artist) => artist.name_si)
		.sort()
		.join(' + ');

const JOINER = /[\u200C\u200D]/g;
/** Sinhala letters and signs a word may hold: anything else on its ends is a stray character. */
const STRAY = /^(?:\u200C|\u200D|\u0DCA)+|(?:\u200C|\u200D)+$/g;

/**
 * Whether two words differ only in joiner characters, with the source's form the standard one:
 * a joiner added in a rakaransaya or yansaya (`්‍ර`, `්‍ය`), or a stray joiner removed.
 *
 * @param {string} ours
 * @param {string} theirs
 */
function standardJoiner(ours, theirs) {
	if (ours.replace(JOINER, '') !== theirs.replace(JOINER, '')) return false;
	const standard = (/** @type {string} */ word) =>
		word.replace(STRAY, '').replace(/\u0DCA(?=[\u0DBB\u0DBA])/g, '\u0DCA\u200D');
	return ours !== theirs && standard(ours) === theirs;
}

/**
 * Builds the plan.
 *
 * @param {Song[]} songs the songs file before the fix
 * @param {SourcePage[]} allPages every source page read
 * @param {Rejection[]} [rejected] corrections read and found wrong
 * @param {ReadTitle[]} [readTitles] titles corrected by reading the sources
 */
export function planFix(songs, allPages, rejected = [], readTitles = []) {
	const isRejected = (/** @type {string} */ id, /** @type {Change} */ c) =>
		rejected.some((r) => (r.id === undefined || r.id === id) && r.from === c.from && r.to === c.to);
	const pages = allPages.filter((page) => page.lines.length >= 2);
	const index = indexPages(pages);
	const ids = songs.map(songId);
	const songWords = songs.map((song) => new Set(song.lyrics.flat().flatMap(words)));

	// How many corpus songs and source pages use each word as written.
	/** @type {Map<string, number>} */
	const used = new Map();
	for (const text of [...songs.map((s) => s.lyrics.flat()), ...pages.map((p) => p.lines)]) {
		const raw = new Set(
			text.flatMap((line) => line.match(WORD) ?? []).map((w) => w.normalize('NFC'))
		);
		for (const word of raw) used.set(word, (used.get(word) ?? 0) + 1);
	}
	const df = (/** @type {string} */ word) => used.get(word.normalize('NFC')) ?? 0;

	/** @type {Map<string, number>} */
	const songsUsing = new Map();
	for (const set of songWords)
		for (const word of set) songsUsing.set(word, (songsUsing.get(word) ?? 0) + 1);
	// For finding copies, a word counts when another song uses it too: a word only one song has is
	// garbled text, while a word only the copies share is the best sign they are one song.
	const known = songWords.map(
		(set) => new Set([...set].filter((w) => (songsUsing.get(w) ?? 0) >= 2))
	);

	/** @type {SongPlan[]} */
	const plans = songs.map((song, i) => ({
		index: i,
		id: ids[i],
		status: song.artists.length === 0 ? 'skipped' : 'not-found',
		sources: [],
		changes: [],
		left: []
	}));

	/** The best page per site for some lyrics. @param {Set<string>} set */
	const bestPages = (set, /** @type {Song} */ song) => {
		/** @type {Map<string, SourcePage>} */
		const best = new Map();
		const found = findPages(set, index);
		// A page crediting one of the song's artists wins over a slightly closer one that doesn't.
		found.sort(
			(a, b) =>
				Number(creditsArtist(song.artists, b.page.artists)) -
					Number(creditsArtist(song.artists, a.page.artists)) || b.overlap - a.overlap
		);
		for (const { page } of found) if (!best.has(page.site)) best.set(page.site, page);
		return { best: [...best.values()], all: found.map((f) => f.page) };
	};
	const found = songs.map((song, i) =>
		song.artists.length === 0 ? { best: [], all: [] } : bestPages(songWords[i], song)
	);
	found.forEach((f, i) => {
		if (f.all.length > 0) {
			plans[i].status = 'ok';
			plans[i].sources = f.best.map((page) => page.url);
		}
	});

	// Sets of copies of one song, by their lyrics alone.
	const parent = songs.map((_, i) => i);
	/** @param {number} i @returns {number} */
	const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
	/** @type {Map<string, number[]>} */
	const byWord = new Map();
	known.forEach((set, i) => {
		if (songs[i].artists.length === 0) return;
		for (const word of set) {
			if ((songsUsing.get(word) ?? 0) > 40) continue;
			const list = byWord.get(word);
			if (list) list.push(i);
			else byWord.set(word, [i]);
		}
	});
	/** For a song, the smaller songs it holds a good part of. @type {Map<number, number[]>} */
	const parts = new Map();
	for (let i = 0; i < songs.length; i++) {
		if (songs[i].artists.length === 0) continue;
		/** @type {Set<number>} */
		const seen = new Set();
		for (const word of known[i])
			for (const j of byWord.get(word) ?? [])
				if (j > i && !seen.has(j)) {
					seen.add(j);
					if (isCopy(known[i], known[j])) parent[root(j)] = root(i);
					else if (overlap(known[i], known[j]) >= SAME_SONG) {
						const [small, large] = known[i].size <= known[j].size ? [i, j] : [j, i];
						parts.set(large, [...(parts.get(large) ?? []), small]);
					}
				}
	}
	/** For a song, its short copies. @type {Map<number, number[]>} */
	const shortCopies = new Map();
	for (const [large, smalls] of parts) {
		const short = shortCopiesOf(
			known[large],
			smalls.map((i) => known[i])
		).map((k) => smalls[k]);
		shortCopies.set(large, short);
		for (const i of short) parent[root(i)] = root(large);
	}
	/** @type {Map<number, number[]>} */
	const groups = new Map();
	songs.forEach((song, i) => {
		if (song.artists.length === 0) return;
		const r = root(i);
		groups.set(r, [...(groups.get(r) ?? []), i]);
	});

	/** @type {{ copies: number[], kept?: number, lyricsFrom?: number, reason: string, resolved: boolean, sources: string[] }[]} */
	const sets = [];
	/** Copies whose artists are another spelling of the original singer's. @type {Set<number>} */
	const variants = new Set();
	const queue = [...groups.values()];
	for (let copies = queue.shift(); copies; copies = queue.shift()) {
		if (copies.length < 2) continue;
		// Sets chain through shared words; every copy must be the same song as the set's largest.
		const first = copies.reduce((a, b) => (known[b].size > known[a].size ? b : a));
		const same = copies.filter(
			(i) =>
				i === first || isCopy(known[first], known[i]) || (shortCopies.get(first) ?? []).includes(i)
		);
		if (same.length < copies.length) {
			queue.push(
				same,
				copies.filter((i) => !same.includes(i))
			);
			continue;
		}
		const setPages = [
			...new Map(copies.flatMap((i) => found[i].all).map((p) => [p.url, p])).values()
		];
		const urls = [...new Set(copies.flatMap((i) => found[i].best.map((p) => p.url)))];
		const artistKeys = [...new Set(copies.map((i) => artistKey(songs[i])))];
		if (setPages.length === 0) {
			sets.push({
				copies,
				reason: 'No lyrics source online holds this song.',
				resolved: false,
				sources: []
			});
			continue;
		}
		/** @type {number[]} */
		let originals = copies;
		let why = '';
		if (artistKeys.length > 1) {
			// The original singers are the copy whose artists the sources all credit; of two such
			// copies, the one with more of them (a duet over one of its singers alone).
			const fully = artistKeys
				.map((key) => {
					const song =
						songs[/** @type {number} */ (copies.find((i) => artistKey(songs[i]) === key))];
					const credited = creditedCount(
						song.artists,
						setPages.flatMap((p) => p.artists)
					);
					return { key, song, credited, all: credited === song.artists.length };
				})
				.filter((k) => k.all)
				.sort((a, b) => b.credited - a.credited);
			let winners = fully.filter((k) => k.credited === fully[0]?.credited);
			// Copies crediting one artist under two spellings (අසංක ප්‍රියමන්ත, අසංක ප්‍රියමන්ත
			// පීරිස්) are one singer: the copy spelled as a source spells the name stays.
			if (winners.length > 1 && winners.every((k) => sameArtists(k.song, winners[0].song))) {
				const names = creditedNames(setPages.flatMap((p) => p.artists)).map(romanKey);
				winners = [
					[...winners].sort(
						(a, b) =>
							Number(b.song.artists.every((x) => names.includes(romanKey(x.name_en)))) -
								Number(a.song.artists.every((x) => names.includes(romanKey(x.name_en)))) ||
							b.song.artist_name_en.length - a.song.artist_name_en.length
					)[0]
				];
				for (const k of fully)
					if (k !== winners[0] && sameArtists(k.song, winners[0].song))
						copies.forEach((i) => {
							if (artistKey(songs[i]) === k.key) variants.add(i);
						});
			}
			if (winners.length !== 1) {
				const crediting = [...new Set(setPages.flatMap((p) => p.artists))];
				sets.push({
					copies,
					reason:
						winners.length === 0
							? `The sources credit ${crediting.join(', ') || 'no artist'}, not all of any copy's artists, so the original singer is not known.`
							: `The sources credit the artists of more than one copy (${winners.map((k) => k.key).join('; ')}), so the original singer is not known.`,
					resolved: false,
					sources: setPages.map((p) => p.url)
				});
				continue;
			}
			originals = copies.filter((i) => artistKey(songs[i]) === winners[0].key || variants.has(i));
			const page = setPages.find((p) => creditsArtist(winners[0].song.artists, p.artists));
			why = `The original singer is ${winners[0].song.artist_name_en || winners[0].song.artist_name_si}, as ${page?.url} credits.`;
		}
		// The most complete lyrics (ADR 0003), with the copy closest to the sources breaking a tie.
		const counted = copies.map(
			(i) =>
				new Set(
					[...songWords[i]].filter(
						(w) =>
							(songsUsing.get(w) ?? 0) >= KNOWN_IN ||
							copies.some((j) => j !== i && songWords[j].has(w))
					)
				)
		);
		const all = new Set(counted.flatMap((s) => [...s]));
		const score = copies.map((_, k) => (all.size === 0 ? 1 : counted[k].size / all.size));
		const sourceWords = new Set(setPages.flatMap((p) => p.lines.flatMap(words)));
		const closeness = copies.map((i) => overlap(songWords[i], sourceWords));
		const order = copies.map((_, k) => k).sort((a, b) => score[b] - score[a] || a - b);
		const top = order.filter((k) => score[order[0]] - score[k] < CLEAR_LEAD);
		const lyricsK =
			top.length === 1
				? top[0]
				: [...top].sort((a, b) => closeness[b] - closeness[a] || copies[a] - copies[b])[0];
		const mostComplete = copies[lyricsK];
		// The entry is an original singer's copy, spelled as the sources spell the singer.
		const entries = originals.filter((i) => !variants.has(i));
		const entryK = entries.includes(mostComplete)
			? lyricsK
			: copies
					.map((_, k) => k)
					.filter((k) => entries.includes(copies[k]))
					.sort((a, b) => score[b] - score[a] || a - b)[0];
		const kept = copies[entryK];
		// A copy with the very same text gives the kept song nothing.
		const lyricsFrom = ids[mostComplete] === ids[kept] ? kept : mostComplete;
		const completeness =
			top.length === 1
				? `Its lyrics are the most complete (${pct(score[lyricsK])} of the set's words).`
				: `Its lyrics are among the most complete (${pct(score[lyricsK])}) and closest to the sources.`;
		sets.push({
			copies,
			kept,
			lyricsFrom: lyricsFrom === kept ? undefined : lyricsFrom,
			reason:
				`${why} ${lyricsFrom === kept ? completeness : `Lyrics from song ${lyricsFrom + 1}: ${completeness}`}`.trim(),
			resolved: true,
			sources: urls.length > 0 ? urls : setPages.slice(0, 2).map((p) => p.url)
		});
	}

	// The text every surviving song ends up with, before corrections.
	/** @type {Map<number, string[][]>} */
	const lyricsOf = new Map();
	sets.forEach((set, k) => {
		for (const i of set.copies) plans[i].set = k + 1;
	});
	for (const set of sets) {
		if (!set.resolved) {
			for (const i of set.copies) {
				plans[i].status = 'unresolved';
				plans[i].reason = set.reason;
				plans[i].sources = set.sources;
			}
			continue;
		}
		const kept = /** @type {number} */ (set.kept);
		for (const i of set.copies) {
			if (i === kept) continue;
			plans[i].status = 'removed';
			plans[i].keptIn = kept;
			plans[i].reason = set.reason;
			plans[i].sources = set.sources;
		}
		plans[kept].status = 'ok';
		plans[kept].sources = set.sources;
		plans[kept].reason = set.reason;
		if (set.lyricsFrom !== undefined) {
			plans[kept].lyricsFrom = set.lyricsFrom;
			lyricsOf.set(kept, songs[set.lyricsFrom].lyrics);
		}
	}

	// Corrections, for every song a source holds that stays.
	for (const plan of plans) {
		if (plan.status !== 'ok') continue;
		const song = songs[plan.index];
		const lyrics = lyricsOf.get(plan.index) ?? song.lyrics;
		const text =
			lyrics === song.lyrics ? songWords[plan.index] : new Set(lyrics.flat().flatMap(words));
		const sources = lyrics === song.lyrics ? found[plan.index].best : bestPages(text, song).best;
		if (sources.length === 0) {
			if (plan.lyricsFrom !== undefined) plan.status = 'changed';
			continue;
		}
		const { changes, left } = correct(lyrics, sources, df);
		plan.left.push(...left);
		// Rejected lyrics corrections are dropped before the titles are fixed from the lyrics.
		const accepted = changes.filter((c) => !isRejected(plan.id, c));
		plan.changes.push(
			...changes,
			...fixTitles(
				song,
				lyrics,
				accepted,
				sources,
				df,
				(from, to) => isRejected(plan.id, { what: 'word', from, to, why: '', sources: [] }),
				readTitles.find((t) => t.id === plan.id && t.from === song.track_name_si)
			)
		);
		const dropped = plan.changes.filter((c) => isRejected(plan.id, c));
		for (const c of dropped)
			plan.left.push({
				line: c.line ?? 0,
				ours: c.from,
				theirs: c.to,
				why: 'read and found wrong',
				source: c.sources[0]
			});
		plan.changes = plan.changes.filter((c) => !dropped.includes(c));
		if (plan.changes.length > 0 || plan.lyricsFrom !== undefined) plan.status = 'changed';
		plan.sources = [...new Set([...plan.sources, ...sources.map((p) => p.url)])];
	}
	return { plans, sets };
}

/**
 * Whether two songs' known words make them copies of one song: they share at least `SAME_SONG` of
 * the smaller's words, and the smaller is not just a small part of the larger. Such a part is a
 * copy only when `shortCopiesOf` says so.
 *
 * @param {Set<string>} a
 * @param {Set<string>} b
 */
export function isCopy(a, b) {
	if (overlap(a, b) < SAME_SONG) return false;
	const [small, large] = a.size <= b.size ? [a, b] : [b, a];
	let shared = 0;
	for (const word of small) if (large.has(word)) shared++;
	return large.size === 0 || shared / large.size >= SAME_SONG;
}

/**
 * Which of the songs a larger song holds a part of are short copies of it: the larger has nearly
 * all their words. When it also holds a part of a different song, it is a medley and has no short
 * copies.
 *
 * @param {Set<string>} large the larger song's known words
 * @param {Set<string>[]} parts the known words of every smaller song it shares `SAME_SONG` with
 * @returns {number[]} positions in `parts`
 */
export function shortCopiesOf(large, parts) {
	return parts.flatMap((part, k) =>
		overlap(part, large) >= SHORT_COPY && parts.every((other) => overlap(part, other) >= SAME_SONG)
			? [k]
			: []
	);
}

/**
 * Whether two songs credit the same singers, allowing for spelling variants of a name.
 *
 * @param {Song} a
 * @param {Song} b
 */
function sameArtists(a, b) {
	return (
		a.artists.length === b.artists.length &&
		a.artists.every((x) =>
			b.artists.some((y) => sameArtist(x.name_si, y.name_si) || sameArtist(x.name_en, y.name_en))
		)
	);
}

/**
 * How alike two lines are letter by letter, ignoring spaces and spelling variants: the share of
 * the shorter line's letter pairs the other has.
 *
 * @param {string} a
 * @param {string} b
 */
export function letterLikeness(a, b) {
	const pairs = (/** @type {string} */ text) => {
		const letters = [...fold(text).replace(/[^\p{L}\p{M}]/gu, '')];
		return new Set(letters.slice(1).map((letter, k) => letters[k] + letter));
	};
	return overlap(pairs(a), pairs(b));
}

/**
 * How many letters a title is from the closest run of whole words in a text, ignoring spaces, so a
 * title whose words are split or run together still lines up with the words it quotes.
 *
 * @param {string} title
 * @param {string} text
 */
export function quoteDistance(title, text) {
	const ours = [...(title.match(WORD) ?? []).join('')];
	/** @type {string[]} */
	const theirs = [];
	// The cost of starting the quote before each letter: free only at the start of a word.
	let row = [0];
	const wordEnds = [0];
	for (const word of text.match(WORD) ?? []) {
		[...word].forEach((letter, k) => {
			theirs.push(letter);
			row.push(k + 1);
		});
		row[theirs.length] = 0;
		wordEnds.push(theirs.length);
	}
	ours.forEach((letter, i) => {
		const next = [i + 1];
		for (let j = 1; j <= theirs.length; j++)
			next[j] = Math.min(
				row[j] + 1,
				next[j - 1] + 1,
				row[j - 1] + (letter === theirs[j - 1] ? 0 : 1)
			);
		row = next;
	});
	return Math.min(...wordEnds.map((end) => row[end]));
}

/** @param {number} share */
const pct = (share) => `${Math.round(share * 1000) / 10}%`;

/**
 * Whether a correction to a word is right when one source has it and no other source backs our
 * word: the source's word must be real, common Sinhala, and ours rare or a non-standard spelling.
 * This is the judgment the user asked for where the sources do not agree.
 *
 * @param {string} from
 * @param {string} to
 * @param {(word: string) => number} df
 */
export function judge(from, to, df) {
	if (standardJoiner(from, to)) return 'the source has the standard joiner';
	const fromParts = from.split(' ');
	const toParts = to.split(' ');
	const fromUse = Math.min(...fromParts.map(df));
	const toUse = Math.min(...toParts.map(df));
	if (fromParts.length !== toParts.length) {
		// A join or split: only when our form is not a word Sinhala text uses and the source's is.
		return fromUse <= 1 && toUse >= 5 ? 'our form is not a word in use; the source’s is' : '';
	}
	if (toUse < 5) return '';
	if (fromUse <= 1) return 'our word is not in use elsewhere; the source’s is common';
	// Two words in use are both real: only a spelling variant of one word (ණ/න, ළ/ල, ද/ඳ, a long
	// or short vowel) is corrected, never a different word, and not a song's spoken word ending
	// (`ඉන්නෙ`/`ඉන්නේ`), which is a style, not a typo.
	if (fold(from) !== fold(to)) return '';
	// A long or short vowel at the end of a word of more than one syllable is how the song is
	// sung (`ඉන්නෙ`/`ඉන්නේ`, `නැතී`/`නැති`), or a different form (`වැරදී` went wrong, `වැරදි`
	// wrong); a hal sign added or dropped (`හිත්`/`හිත`, `මල`/`මල්`) is a different form too.
	const ending = (/** @type {string} */ word) => word.replace(/[ිීුූෙේොෝැෑ]$/u, '');
	if ([...from].length >= 3 && ending(from) === ending(to)) return '';
	if (from.replaceAll('්', '') === to.replaceAll('්', '')) return '';
	return toUse >= 4 * fromUse
		? `the source’s spelling is far more common (${toUse} songs to ${fromUse})`
		: '';
}

/**
 * Corrects the lyrics against the sources: typo-like word differences and missing lines.
 *
 * @param {string[][]} lyrics
 * @param {SourcePage[]} sources at most one page per site
 * @param {(word: string) => number} df
 * @returns {{ changes: Change[], left: Difference[] }}
 */
export function correct(lyrics, sources, df) {
	const ours = lyrics.flat();
	/** @type {Change[]} */
	const changes = [];
	/** @type {Difference[]} */
	const left = [];
	const perSite = sources.map((page) => {
		const theirs = page.lines.filter(Boolean);
		const pair = pairLines(ours, theirs);
		return { page, theirs, pair };
	});
	ours.forEach((line, n) => {
		/** @type {Map<string, { to: string, kind: string, page: SourcePage }[]>} */
		const proposals = new Map();
		/** @type {SourcePage[]} */
		const backing = [];
		for (const { page, theirs, pair } of perSite) {
			if (pair[n] < 0) continue;
			backing.push(page);
			for (const fix of diffLine(line, theirs[pair[n]])) {
				if (fix.kind === 'wording') {
					left.push({
						line: n + 1,
						ours: fix.from,
						theirs: fix.to,
						why: 'different wording',
						source: page.url
					});
					continue;
				}
				proposals.set(fix.from, [...(proposals.get(fix.from) ?? []), { ...fix, page }]);
			}
		}
		for (const [from, list] of proposals) {
			const tos = [...new Set(list.map((p) => p.to))];
			const urls = list.map((p) => p.page.url);
			// A site that has the line but writes our word as we do backs our word.
			const backsOurs = backing.filter((page) => !list.some((p) => p.page === page));
			let to = '';
			let why = '';
			const joinerOnly =
				tos.length === 1 && from.replace(JOINER, '') === tos[0].replace(JOINER, '');
			if (joinerOnly && !standardJoiner(from, tos[0])) {
				why = 'the source’s joiner is not the standard spelling';
			} else if (list.length >= 2 && tos.length === 1 && df(from) <= 3 * df(tos[0])) {
				to = tos[0];
				why = 'two sources agree';
			} else if (list.length >= 2 && tos.length === 1) {
				why = `two sources agree, but our spelling is far more common (${df(from)} songs to ${df(tos[0])})`;
			} else if (backsOurs.length > 0) {
				why = `another source (${backsOurs[0].url}) writes our word`;
			} else {
				const ranked = [...tos].sort((a, b) => df(b) - df(a));
				const verdict = judge(from, ranked[0], df);
				if (verdict) {
					to = ranked[0];
					why = tos.length > 1 ? `the sources differ; ${verdict}` : `one source; ${verdict}`;
				} else
					why =
						tos.length > 1 ? 'the sources differ' : 'one source, and the word may not be a typo';
			}
			if (to && line.includes(from)) {
				changes.push({ what: 'word', line: n + 1, from, to, why, sources: urls });
			} else {
				for (const p of list)
					left.push({ line: n + 1, ours: from, theirs: p.to, why, source: p.page.url });
			}
		}
	});
	// Lines both sources have that our text is missing.
	if (perSite.length >= 2) {
		const [a, b] = perSite;
		const usedA = new Set(a.pair);
		const ourWords = new Set(ours.flatMap(words));
		a.theirs.forEach((line, k) => {
			if (usedA.has(k)) return;
			const other = b.theirs.find((l) => lineLikeness(line, l) >= 0.8 && fold(l) === fold(line));
			if (!other) return;
			const lineWords = new Set(words(line));
			if (lineWords.size < 2 || overlap(lineWords, ourWords) >= 0.5) return;
			// Our text may have the line spaced or spelled differently.
			if (ours.some((our) => letterLikeness(our, line) >= 0.5)) return;
			// Insert after our line paired with the source line before it.
			const anchor = a.pair.lastIndexOf(k - 1);
			if (anchor < 0) return;
			changes.push({
				what: 'line',
				line: anchor + 1,
				from: '',
				to: line,
				why: 'two sources have this line and ours does not',
				sources: [a.page.url, b.page.url]
			});
		});
	}
	return { changes, left };
}

/** Romanises Sinhala text roughly, for telling whether an English title reads as the Sinhala. */
const ROMAN = Object.entries({
	අ: 'a',
	ආ: 'aa',
	ඇ: 'ae',
	ඈ: 'ae',
	ඉ: 'i',
	ඊ: 'ee',
	උ: 'u',
	ඌ: 'oo',
	එ: 'e',
	ඒ: 'e',
	ඔ: 'o',
	ඕ: 'o',
	ක: 'k',
	ඛ: 'k',
	ග: 'g',
	ඝ: 'g',
	ඟ: 'ng',
	ච: 'ch',
	ඡ: 'ch',
	ජ: 'j',
	ඣ: 'j',
	ඤ: 'gn',
	ඥ: 'gn',
	ට: 't',
	ඨ: 't',
	ඩ: 'd',
	ඪ: 'd',
	ණ: 'n',
	ඬ: 'nd',
	ත: 'th',
	ථ: 'th',
	ද: 'd',
	ධ: 'd',
	න: 'n',
	ඳ: 'nd',
	ප: 'p',
	ඵ: 'p',
	බ: 'b',
	භ: 'b',
	ම: 'm',
	ඹ: 'mb',
	ය: 'y',
	ර: 'r',
	ල: 'l',
	ව: 'w',
	ශ: 'sh',
	ෂ: 'sh',
	ස: 's',
	හ: 'h',
	ළ: 'l',
	ෆ: 'f',
	'ං': 'n',
	'ඃ': 'h'
});
const SIGNS = Object.entries({
	'ා': 'aa',
	'ැ': 'ae',
	'ෑ': 'ae',
	'ි': 'i',
	'ී': 'ee',
	'ු': 'u',
	'ූ': 'oo',
	'ෙ': 'e',
	'ේ': 'e',
	'ෛ': 'ai',
	'ො': 'o',
	'ෝ': 'o',
	'ෞ': 'au',
	'ෘ': 'ru',
	'්': ''
});
const CONSONANTS = new Map(ROMAN);
const VOWEL_SIGNS = new Map(SIGNS);

/** @param {string} text */
export function romanise(text) {
	let out = '';
	const chars = [...text.normalize('NFC').replace(JOINER, '')];
	chars.forEach((char, k) => {
		const sign = VOWEL_SIGNS.get(char);
		if (sign !== undefined) {
			out += sign;
			return;
		}
		const letter = CONSONANTS.get(char);
		if (letter === undefined) {
			out += char;
			return;
		}
		out += letter;
		const next = chars[k + 1];
		const isConsonant = !'අආඇඈඉඊඋඌඑඒඔඕංඃ'.includes(char);
		if (isConsonant && (next === undefined || !VOWEL_SIGNS.has(next))) out += 'a';
	});
	return out;
}

/** How far an English title is from reading as the Sinhala title, in folded letters. */
export function readingDistance(/** @type {string} */ english, /** @type {string} */ sinhala) {
	return distance(romanKey(english), romanKey(romanise(sinhala)));
}

/**
 * Fixes the Sinhala title's typos against the sources and the corrected lyrics, and the English
 * title when it does not read as the Sinhala title and a source's does.
 *
 * @param {Song} song
 * @param {string[][]} lyrics the lyrics the song keeps, before corrections
 * @param {Change[]} changes the lyrics' corrections
 * @param {SourcePage[]} sources
 * @param {(word: string) => number} df
 * @param {(from: string, to: string) => boolean} isWrong whether a word correction was rejected
 * @param {ReadTitle} [readTitle] the title corrected by reading, which the word rules leave as it is
 * @returns {Change[]}
 */
function fixTitles(song, lyrics, changes, sources, df, isWrong, readTitle) {
	/** @type {Change[]} */
	const out = [];
	const title = song.track_name_si;
	// The corrected lyrics' words that a source also has: a source-backed spelling.
	const fixed = lyrics
		.flat()
		.map((line, n) =>
			changes
				.filter((c) => c.what === 'word' && c.line === n + 1)
				.reduce((text, c) => replaceWord(text, c.from, c.to), line)
		);
	const sourceWords = new Set(sources.flatMap((p) => p.lines.flatMap((l) => l.match(WORD) ?? [])));
	const lyricWords = new Set(
		fixed.flatMap((l) => l.match(WORD) ?? []).filter((w) => sourceWords.has(w))
	);
	// A word that is right elsewhere in the song can be wrong in the title: a correction to more than
	// a spelling variant must bring the title closer to what it quotes, the lyrics or a source's title.
	const quoted = [fixed.join('\n'), ...sources.flatMap((p) => p.title_si || [])];
	const isCloser = (/** @type {string} */ to, /** @type {string} */ from) =>
		quoted.some((text) => quoteDistance(to, text) < quoteDistance(from, text));
	let newTitle = readTitle?.to ?? title;
	const titleWords = readTitle ? [] : (title.match(WORD) ?? []);
	for (const word of titleWords) {
		if (lyricWords.has(word)) continue;
		const fromSources = sources
			.filter((p) => p.title_si)
			.flatMap((p) => diffLine(title, p.title_si))
			.filter((fix) => fix.from === word && fix.kind === 'typo')
			.map((fix) => fix.to);
		const fromLyrics = [...lyricWords].filter(
			(w) => fold(w) === fold(word) || (distance(w, word) === 1 && [...word].length >= 3)
		);
		const candidates = [...new Set([...fromSources, ...fromLyrics])].filter(
			(w) =>
				w !== word &&
				!isWrong(word, w) &&
				(fold(w) === fold(word) || isCloser(replaceWord(newTitle, word, w), newTitle))
		);
		if (candidates.length === 0) continue;
		const best = candidates.sort((a, b) => df(b) - df(a))[0];
		// A source's title and the song's own source-backed lyrics agreeing is two sources; else the
		// same judgment as for a lyrics word.
		const agree = fromSources.includes(best) && fromLyrics.includes(best);
		if (!agree && !judge(word, best, df)) continue;
		newTitle = replaceWord(newTitle, word, best);
	}
	if (newTitle !== title)
		out.push({
			what: 'title_si',
			from: title,
			to: newTitle,
			why: readTitle
				? `read against the sources: ${readTitle.reason}`
				: 'the title’s words are spelled as in the sources’ lyrics',
			sources: sources.map((p) => p.url)
		});
	const english = song.track_name_en ?? '';
	const reading = romanKey(romanise(newTitle));
	const mine = romanKey(english);
	// An English title that reads as the start of a long Sinhala title is shortened, not wrong.
	const shortened = mine.length >= 4 && distance(mine, reading.slice(0, mine.length)) <= 1;
	if (english && !shortened && distance(mine, reading) > 2) {
		const better = sources
			.filter((p) => p.title_en)
			.map((p) => ({ p, d: readingDistance(p.title_en, newTitle) }))
			.sort((a, b) => a.d - b.d)[0];
		if (better && better.d === 0 && better.p.title_en !== english)
			out.push({
				what: 'title_en',
				from: english,
				to: better.p.title_en,
				why: 'ours does not read as the Sinhala title; the source’s does',
				sources: [better.p.url]
			});
	}
	return out;
}
