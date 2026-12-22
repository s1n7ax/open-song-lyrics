import { describe, expect, it } from 'vitest';
import {
	isCopy,
	judge,
	letterLikeness,
	planFix,
	quoteDistance,
	readingDistance,
	shortCopiesOf
} from './plan.js';

/** How many songs or pages use each word, for `judge`. @param {Record<string, number>} uses */
const usage = (uses) => (/** @type {string} */ word) => uses[word] ?? 0;

describe('judge', () => {
	it('takes the source’s standard joiner', () => {
		expect(judge('ප්රේමය', 'ප්‍රේමය', usage({}))).toMatch(/joiner/);
	});

	it('corrects a word nobody else uses to a common one', () => {
		expect(judge('තුට්න්', 'තුටින්', usage({ තුටින්: 40 }))).toMatch(/not in use/);
	});

	it('corrects a spelling variant to a far more common spelling', () => {
		expect(judge('සුවද', 'සුවඳ', usage({ සුවද: 20, සුවඳ: 200 }))).toMatch(/far more common/);
	});

	it('keeps a different word, a sung word ending and a hal sign', () => {
		expect(judge('හීනය', 'හීනේ', usage({ හීනය: 30, හීනේ: 300 }))).toBe('');
		expect(judge('ඉන්නෙ', 'ඉන්නේ', usage({ ඉන්නෙ: 30, ඉන්නේ: 300 }))).toBe('');
		expect(judge('වැරදී', 'වැරදි', usage({ වැරදී: 30, වැරදි: 300 }))).toBe('');
		expect(judge('මල', 'මල්', usage({ මල: 300, මල්: 3000 }))).toBe('');
	});

	it('keeps a spelling that is nearly as common as the source’s', () => {
		expect(judge('සද', 'සඳ', usage({ සද: 100, සඳ: 200 }))).toBe('');
	});
});

describe('isCopy', () => {
	it('takes songs sharing 40% of their words as copies, but not a small part of a larger song', () => {
		const song = new Set('අ ආ ඇ ඈ ඉ ඊ උ ඌ එ ඒ'.split(' '));
		expect(isCopy(song, new Set('අ ආ ඇ ඈ ඉ ක ඛ ග'.split(' ')))).toBe(true);
		expect(isCopy(song, new Set(['අ', 'ආ']))).toBe(false);
	});
});

describe('shortCopiesOf', () => {
	const large = new Set('අ ආ ඇ ඈ ඉ ඊ උ ඌ එ ඒ'.split(' '));
	const opening = new Set(['අ', 'ආ', 'ඇ']);
	const other = new Set(['උ', 'ඌ', 'ක', 'ඛ']);

	it('takes a song whose words are nearly all in the larger one', () => {
		expect(shortCopiesOf(large, [opening, new Set(['අ', 'ආ'])])).toEqual([0, 1]);
	});

	it('leaves the parts of a medley, and a song that shares only some words', () => {
		expect(shortCopiesOf(large, [opening, other])).toEqual([]);
		expect(shortCopiesOf(large, [other])).toEqual([]);
	});
});

describe('quoteDistance', () => {
	it('compares a title with the closest whole words of the text, however they are spaced', () => {
		const text = 'හෙට\nමන්ද නාව කාරණාව, යන්න';
		expect(quoteDistance('මන්දනාව කාරණාව', text)).toBe(0);
		expect(quoteDistance('වන්දනාව කාරණාව', text)).toBe(1);
		// A quote ends with its word, so a title that drops the last letter is still off by it.
		expect(quoteDistance('ලියතඹර', 'ලියතඹරා මල')).toBe(1);
		expect(quoteDistance('දවසක්', '')).toBe(5);
	});
});

describe('letterLikeness', () => {
	it('sees a line spaced differently as the same line', () => {
		expect(letterLikeness('මන මත් කරන්නේ මල් හී සරාමයි', 'මනමත් කරන්නේ මල්හීසරාමයි')).toBe(1);
	});
});

describe('readingDistance', () => {
	it('tells an English title that reads as the Sinhala from one that does not', () => {
		expect(readingDistance('Raa Pal Rakina', 'රෑ පැල් රකින')).toBe(0);
		expect(readingDistance('re pel rakina', 'රෑ පැල් රකින')).toBeGreaterThan(1);
	});
});

/** @param {string} si @param {string} en */
const artist = (si, en) => ({ name_si: si, name_en: en });
const lyrics = [
	['තාරුකා නිවා දුර ඈත තනි වෙලා', 'කොහේ ගියාද දිව්‍යාංගනා'],
	['ජීවිතේ කියා පෙරදාක රැවටිලා', 'මගේ නොවේද දිව්‍යාංගනා']
];
/**
 * @param {Partial<import('../song-dedup/dedup.js').Song>} fields
 * @returns {import('../song-dedup/dedup.js').Song}
 */
const song = (fields) => ({
	track_id: 1,
	track_name_en: 'Tharuka Niwa',
	track_name_si: 'තාරුකා නිවා',
	album_name_en: '',
	album_name_si: '',
	artist_name_en: 'Ajith Bandara',
	artist_name_si: 'අජිත් බණ්ඩාර',
	artists: [artist('අජිත් බණ්ඩාර', 'Ajith Bandara')],
	artist_rating: null,
	lyrics,
	...fields
});
/** @param {Partial<import('./sources.js').SourcePage>} fields */
const page = (fields) => ({
	url: 'https://lankawebsites.com/lyrics/ajith-bandara/tharuka-niva',
	site: 'lw',
	title_en: 'Tharuka Niva',
	title_si: 'තාරුකා නිවා',
	artists: ['Ajith Bandara'],
	lines: lyrics.flat(),
	...fields
});
const sanka = {
	artist_name_en: 'Sanka Dineth',
	artist_name_si: 'සංක දිනෙත්',
	artists: [artist('සංක දිනෙත්', 'Sanka Dineth')]
};

describe('planFix', () => {
	it('keeps only the original singer’s copy, with the most complete lyrics', () => {
		const songs = [
			song({ ...sanka, lyrics: [...lyrics, ['දෑස රිදවනා කඳුලැල් මකා']] }),
			song({ track_name_si: 'තාරුකා නිවා දූර' })
		];
		const { plans } = planFix(songs, [page({ title_si: 'තාරුකා නිවා දුර' })]);
		expect(plans.map((p) => p.status)).toEqual(['removed', 'changed']);
		expect(plans[0].keptIn).toBe(1);
		expect(plans[1].lyricsFrom).toBe(0);
		expect(plans[1].changes).toContainEqual(
			expect.objectContaining({ what: 'title_si', from: 'තාරුකා නිවා දූර', to: 'තාරුකා නිවා දුර' })
		);
	});

	const verses = [
		...lyrics,
		['සඳ පායා ගුවන් තලේ ඉහළ', 'මල් පිපී සුවඳ හමයි වනයේ'],
		['ගඟ ගලා බසී මුහුද සොයා', 'කුරුල්ලෝ ගයති මිහිරි ගී'],
		['හිරු බැස යන සැඳෑ කලක', 'රළ නැඟී බිඳෙයි වෙරළ මත']
	];
	// A word counts only when other songs use it. Songs with no artist are never copies.
	const usingTheWords = [1, 2].map(() => song({ artists: [], lyrics: verses.slice(2) }));

	it('merges a copy that holds only the opening of the song into the full one', () => {
		const songs = [song({ track_name_si: 'තාරුකා' }), song({ lyrics: verses }), ...usingTheWords];
		const { plans } = planFix(songs, [page({ lines: verses.flat() })]);
		expect(plans.map((p) => p.status)).toEqual(['removed', 'ok', 'skipped', 'skipped']);
		expect(plans[0].keptIn).toBe(1);
	});

	it('lists a short and a full copy no source holds as one unresolved set', () => {
		const songs = [song({ ...sanka }), song({ lyrics: verses }), ...usingTheWords];
		const { plans } = planFix(songs, []);
		expect(plans.map((p) => p.status)).toEqual(['unresolved', 'unresolved', 'skipped', 'skipped']);
		expect(plans[0].set).toBe(plans[1].set);
	});

	it('does not count a song as changed when the most complete copy has the same text', () => {
		const { plans } = planFix([song({ ...sanka }), song({})], [page({})]);
		expect(plans.map((p) => p.status)).toEqual(['removed', 'ok']);
		expect(plans[1].lyricsFrom).toBeUndefined();
	});

	it('leaves copies whose original singer no source names unresolved and unchanged', () => {
		const songs = [song({ ...sanka }), song({})];
		const { plans } = planFix(songs, [page({ artists: ['Somebody Else'] })]);
		expect(plans.map((p) => p.status)).toEqual(['unresolved', 'unresolved']);
		expect(plans[0].reason).toMatch(/original singer is not known/);
	});

	it('changes a word two sources agree on, and not one another source writes as we do', () => {
		const ours = [['සද පායා ගුවන් තලේ ඉහළ', 'මල් පිපී හිනැහෙයි']];
		const theirs = ['සඳ පායා ගුවන් තලේ ඉහළ', 'මල් පිපී සිනැහෙයි'];
		const songs = [song({ lyrics: ours })];
		const lw = page({ lines: theirs });
		const ssb = page({
			url: 'https://www.sinhalasongbook.com/x/',
			site: 'ssb',
			lines: ['සඳ පායා ගුවන් තලේ ඉහළ', 'මල් පිපී හිනැහෙයි']
		});
		const { plans } = planFix(songs, [lw, ssb]);
		expect(plans[0].changes.filter((c) => c.what === 'word')).toEqual([
			expect.objectContaining({ line: 1, from: 'සද', to: 'සඳ', why: 'two sources agree' })
		]);
		expect(plans[0].left).toContainEqual(
			expect.objectContaining({ ours: 'හිනැහෙයි', theirs: 'සිනැහෙයි' })
		);
	});

	it('leaves a song no source holds, and skips a song with no artist', () => {
		const songs = [
			song({ lyrics: [['වෙනත් ගීයක පද මෙහි ඇත', 'කිසිවෙක් නොදනී']] }),
			song({ artists: [] })
		];
		const { plans } = planFix(songs, [page({})]);
		expect(plans.map((p) => p.status)).toEqual(['not-found', 'skipped']);
	});

	it('does not make a correction listed as read and found wrong', () => {
		const ours = [['සද පායා ගුවන් තලේ ඉහළ', 'මල් පිපී හිනැහෙයි']];
		const songs = [song({ lyrics: ours })];
		const pages = [
			page({ lines: ['සඳ පායා ගුවන් තලේ ඉහළ', 'මල් පිපී හිනැහෙයි'] }),
			page({
				url: 'https://www.sinhalasongbook.com/x/',
				site: 'ssb',
				lines: ['සඳ පායා ගුවන් තලේ ඉහළ', 'මල් පිපී හිනැහෙයි']
			})
		];
		const id = planFix(songs, pages).plans[0].id;
		const { plans } = planFix(songs, pages, [{ id, from: 'සද', to: 'සඳ', reason: 'test' }]);
		expect(plans[0].changes).toEqual([]);
		expect(plans[0].status).toBe('ok');
		const everywhere = planFix(songs, pages, [{ from: 'සද', to: 'සඳ', reason: 'test' }]);
		expect(everywhere.plans[0].changes).toEqual([]);
	});

	describe('titles', () => {
		const ours = [['මන්දනාව කාරනාව යන්න අපේ වන්දනාව', 'දවසක් දා රෑ වසන්ත සැණකෙලියේ']];
		const theirs = ['මන්ද නාව කාරණාව යන්න අපේ වන්දනාව', 'දවසක් දා රෑ වසන්ත සැණකෙලියේ'];
		const titled = (/** @type {string} */ title, /** @type {any[]} */ readTitles = []) => {
			// Other songs and pages use the words, so the judgment takes them as common.
			const songs = [
				song({ track_name_si: title, lyrics: ours }),
				...Array.from({ length: 6 }, () =>
					song({ artists: [], lyrics: [['වන්දනාව කාරණාව දවසක් දා රෑ']] })
				)
			];
			const { plans } = planFix(songs, [page({ lines: theirs, title_si: '' })], [], readTitles);
			return plans[0];
		};
		const newTitle = (/** @type {import('./plan.js').SongPlan} */ plan) =>
			plan.changes.find((c) => c.what === 'title_si')?.to;

		it('does not take a word from elsewhere in the song that the title does not quote', () => {
			expect(newTitle(titled('මන්දනාව කාරනාව යන්න අපේ වන්දනාව'))).toBe(
				'මන්දනාව කාරණාව යන්න අපේ වන්දනාව'
			);
			expect(newTitle(titled('දවසක්ද ර'))).toBeUndefined();
		});

		it('takes a title corrected by reading the sources', () => {
			const read = { from: 'දවසක්ද ර', to: 'දවසක් දා රෑ', reason: 'test' };
			const id = titled('දවසක්ද ර').id;
			expect(newTitle(titled('දවසක්ද ර', [{ ...read, id }]))).toBe('දවසක් දා රෑ');
			expect(newTitle(titled('දවසක්ද ර', [{ ...read, id: 'other' }]))).toBeUndefined();
		});
	});
});
