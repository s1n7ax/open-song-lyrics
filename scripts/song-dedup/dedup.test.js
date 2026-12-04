import { describe, expect, it } from 'vitest';
import { dedupCorpus, findDuplicates, matchKey, overlap, PickError, songId } from './dedup.js';
import { fold, lyricWords, titleKey, words } from './text.js';

describe('titleKey', () => {
	it('ignores spacing, punctuation and joiners', () => {
		expect(titleKey('හද විමන් දොරින්')).toBe(titleKey('හදවිමන් දොරින්'));
		expect(titleKey('හිඳීවි කොතැනක හෝ...')).toBe(titleKey('හිඳීවි කොතැනක හෝ'));
		expect(titleKey('ප්‍රංශ යුවතියන්')).toBe(titleKey('ප්රංශ යුවතියන්'));
	});

	it('keeps different words apart', () => {
		expect(titleKey('අම්මා')).not.toBe(titleKey('අප්පච්චී'));
	});
});

describe('fold', () => {
	it('folds spelling variants into one', () => {
		expect(fold('කඳුළු')).toBe(fold('කදුලු'));
		expect(fold('මූණ')).toBe(fold('මුන'));
		expect(fold('ප්‍රේමය')).toBe(fold('ප්රේමය'));
		expect(fold('ආදරේ')).toBe(fold('අදරෙ'));
	});
});

describe('words and lyricWords', () => {
	it('splits on spaces, punctuation and repeat marks', () => {
		expect(words('ආයේ නාවත් කම් නෑ ඉතිං //')).toEqual(words('ආයේ, නාවත් කම් නෑ ඉතිං...'));
	});

	it('counts a verse written out again once', () => {
		const once = [['මල් පිපිලා', 'සුවඳ හමයි']];
		const twice = [...once, ['මල් පිපිලා', 'සුවඳ හමයි']];
		expect(lyricWords(twice)).toEqual(lyricWords(once));
	});
});

/**
 * @param {Partial<import('./dedup.js').Song>} fields
 * @returns {import('./dedup.js').Song}
 */
function song(fields) {
	return {
		track_id: 1,
		track_name_en: 'Song',
		track_name_si: 'ගීතය',
		track_rating: null,
		album_name_en: '',
		album_name_si: '',
		artist_name_en: 'Singer',
		artist_name_si: 'ගායකයා',
		artists: [{ name_si: 'ගායකයා', name_en: 'Singer' }],
		artist_rating: null,
		lyrics: [['මල් පිපිලා සුවඳ හමයි']],
		...fields
	};
}

describe('matchKey', () => {
	it('matches the same artists in any order and credit wording', () => {
		const a = { name_si: 'අ', name_en: 'A' };
		const b = { name_si: 'බ', name_en: 'B' };
		expect(matchKey(song({ artist_name_si: 'අ සහ බ', artists: [a, b] }))).toBe(
			matchKey(song({ artist_name_si: 'බ feat. අ', artists: [b, a] }))
		);
	});

	it('never matches a song with no artist', () => {
		expect(matchKey(song({ artists: [] }))).toBeUndefined();
	});
});

describe('overlap', () => {
	it('measures against the smaller set', () => {
		expect(overlap(new Set(['a', 'b']), new Set(['a', 'b', 'c', 'd']))).toBe(1);
		expect(overlap(new Set(['a', 'x']), new Set(['a', 'b']))).toBe(0.5);
		expect(overlap(new Set(), new Set(['a']))).toBe(0);
	});
});

/**
 * Songs that make every word of the fixtures known, the way the rest of the corpus does.
 *
 * @param {string[][]} lyrics
 */
function corpusUsing(lyrics) {
	return [1, 2, 3].map((n) =>
		song({ track_name_si: `වෙනත් ${n}`, artists: [], track_id: 100 + n, lyrics })
	);
}

const VERSE_1 = ['සඳ එළිය වගේ ඇවිදින්', 'හද නොපැතු දිනක රහසින්'];
const VERSE_2 = ['බැස නොයන් මා සිත් අහසින්', 'අත පොවනු නොහැකි දුරකින්'];
const VERSE_3 = ['සිලි සිලිය පවා සුළඟින්', 'තනි මැකුවෙ ඔබේ සුවඳින්'];
const OTHER_SONG = [['අම්මා අම්මා මගේ අම්මා', 'පුංචි කාලේ නැළවූ අම්මා']];
const known = corpusUsing([VERSE_1, VERSE_2, VERSE_3, ...OTHER_SONG]);

describe('findDuplicates', () => {
	it('keeps the copy with more distinct lyrics over one that writes a verse out again', () => {
		const full = song({ track_id: 10, lyrics: [VERSE_1, VERSE_2, VERSE_3] });
		const repeated = song({ track_id: 11, lyrics: [VERSE_1, VERSE_2, VERSE_1, VERSE_2, VERSE_1] });
		const { sets } = findDuplicates([repeated, full, ...known], []);
		expect(sets).toHaveLength(1);
		expect(sets[0].kept.song).toBe(full);
		expect(sets[0].how).toBe('clear');
		expect(sets[0].removed.map((copy) => copy.song)).toEqual([repeated]);
	});

	it('does not count garbled text', () => {
		const clean = song({ track_id: 10, lyrics: [VERSE_1, VERSE_2, VERSE_3] });
		const garbled = song({
			track_id: 11,
			lyrics: [VERSE_1, VERSE_2, ['ඝඪඵ ක්ෂඥ ඣඤ', 'ෆඹඳ ඟඬ ඦඥ ඍඎ', 'ඐඏ ඎඍ ඖඓ']]
		});
		const { sets } = findDuplicates([garbled, clean, ...known], []);
		expect(sets[0].kept.song).toBe(clean);
	});

	it('keeps songs whose lyrics are a different song', () => {
		const a = song({ track_id: 10, lyrics: [VERSE_1, VERSE_2] });
		const b = song({ track_id: 11, lyrics: OTHER_SONG });
		const { sets, different } = findDuplicates([a, b, ...known], []);
		expect(sets).toEqual([]);
		expect(different).toHaveLength(1);
		expect(different[0].groups.map((group) => group.map((copy) => copy.song))).toEqual([[a], [b]]);
	});

	it('keeps the copy with more fields filled in when the lyrics are the same', () => {
		const bare = song({ track_id: 10, lyrics: [VERSE_1, VERSE_2] });
		const rated = song({ track_id: 11, lyrics: [VERSE_1, VERSE_2], track_rating: '3' });
		const { sets } = findDuplicates([bare, rated, ...known], []);
		expect(sets[0].how).toBe('same');
		expect(sets[0].kept.song).toBe(rated);
	});

	it('stops when no copy is clearly more complete and no pick decides', () => {
		const a = song({ track_id: 10, lyrics: [VERSE_1, VERSE_2, ['සිලි සිලිය පවා සුළඟින්']] });
		const b = song({ track_id: 11, lyrics: [VERSE_1, VERSE_2, ['තනි මැකුවෙ ඔබේ සුවඳින්']] });
		expect(() => findDuplicates([a, b, ...known], [])).toThrow(PickError);

		/** @type {import('./dedup.js').Pick} */
		const pick = { title: 'ගීතය', artists: ['ගායකයා'], keep: songId(b), reason: 'Read it.' };
		const { sets, unusedPicks } = findDuplicates([a, b, ...known], [pick]);
		expect(sets[0].kept.song).toBe(b);
		expect(sets[0].how).toBe('pick');
		expect(sets[0].reason).toBe('Read it.');
		expect(unusedPicks).toEqual([]);
	});

	it('decides each set of a match with its own pick', () => {
		const verse = (/** @type {string} */ line) => [VERSE_1[0], VERSE_1[1], line];
		const a1 = song({ track_id: 10, lyrics: [verse('සිලි සිලිය පවා සුළඟින්')] });
		const a2 = song({ track_id: 11, lyrics: [verse('තනි මැකුවෙ ඔබේ සුවඳින්')] });
		const mother = OTHER_SONG[0];
		const b1 = song({ track_id: 12, lyrics: [[...mother, VERSE_2[0]]] });
		const b2 = song({ track_id: 13, lyrics: [[...mother, VERSE_2[1]]] });
		const pick = (/** @type {import('./dedup.js').Song} */ keep) => ({
			title: 'ගීතය',
			artists: ['ගායකයා'],
			keep: songId(keep),
			reason: `Keep ${keep.track_id}.`
		});
		const { sets, different } = findDuplicates([a1, a2, b1, b2, ...known], [pick(b2), pick(a1)]);
		expect(different).toHaveLength(1);
		expect(sets.map((set) => set.kept.song)).toEqual([a1, b2]);
	});

	it('stops on a pick that names no copy of its set', () => {
		const a = song({ track_id: 10, lyrics: [VERSE_1, VERSE_2, VERSE_3] });
		const b = song({ track_id: 11, lyrics: [VERSE_1] });
		/** @type {import('./dedup.js').Pick} */
		const pick = { title: 'ගීතය', artists: ['ගායකයා'], keep: 'deadbeef', reason: '' };
		expect(() => findDuplicates([a, b, ...known], [pick])).toThrow(/names no copy/u);
	});

	it('reports a pick that matches no set', () => {
		/** @type {import('./dedup.js').Pick} */
		const pick = { title: 'නැති ගීතය', artists: ['ගායකයා'], keep: 'deadbeef', reason: '' };
		expect(findDuplicates(known, [pick]).unusedPicks).toEqual([pick]);
	});

	it('fills empty fields in pairs from the most complete removed copy that has them', () => {
		const kept = song({ track_id: 10, lyrics: [VERSE_1, VERSE_2, VERSE_3] });
		const albumOnly = song({
			track_id: 11,
			lyrics: [VERSE_1, VERSE_2],
			album_name_en: 'Only English',
			album_name_si: ''
		});
		const full = song({
			track_id: 12,
			lyrics: [VERSE_1],
			album_name_en: 'Album',
			album_name_si: 'ඇල්බමය',
			track_rating: '4',
			artist_rating: '9'
		});
		const { sets } = findDuplicates([kept, albumOnly, full, ...known], []);
		expect(sets[0].kept.song).toBe(kept);
		expect(sets[0].fills.map((fill) => [fill.fields, fill.from.song])).toEqual([
			[['album_name_en', 'album_name_si'], full],
			[['track_rating', 'artist_rating'], full]
		]);
	});
});

/** @param {Record<string, unknown>[]} songs */
function corpusText(songs) {
	return JSON.stringify(songs, null, 2);
}

describe('dedupCorpus', () => {
	it('removes the duplicates and changes no other line', () => {
		const removed = song({ track_id: 11, lyrics: [VERSE_1] });
		const kept = song({ track_id: 10, lyrics: [VERSE_1, VERSE_2, VERSE_3] });
		const input = [kept, ...known, removed];
		const text = corpusText(input);
		const result = dedupCorpus(text, []);
		expect(result.text).toBe(corpusText([kept, ...known]));
		expect(dedupCorpus(result.text, []).text).toBe(result.text);
	});

	it('rewrites only the filled lines, and adds a missing field before artist_rating', () => {
		/** @type {Record<string, unknown>} */
		const kept = { ...song({ track_id: 10, lyrics: [VERSE_1, VERSE_2, VERSE_3] }) };
		delete kept.track_rating;
		kept.album_name_en = null;
		kept.album_name_si = null;
		const removed = song({
			track_id: 11,
			lyrics: [VERSE_1],
			album_name_en: 'Album',
			album_name_si: 'ඇල්බමය',
			track_rating: '4',
			artist_rating: '9'
		});
		const text = corpusText([removed, kept, ...known]);
		const result = dedupCorpus(text, []);
		const out = JSON.parse(result.text);
		expect(out).toHaveLength(1 + known.length);
		expect(out[0]).toEqual({
			...kept,
			album_name_en: 'Album',
			album_name_si: 'ඇල්බමය',
			track_rating: '4',
			artist_rating: '9'
		});
		expect(result.text).toContain('    "track_rating": "4",\n    "artist_rating": "9",');
		expect(result.text.split('\n').slice(-30)).toEqual(text.split('\n').slice(-30));
	});
});
