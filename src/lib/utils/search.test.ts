import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
	buildLyricsKey,
	buildTitleKeys,
	createMatcher,
	findMatch,
	lyricLines,
	searchKeys,
	searchSongs,
	toKey,
	type SearchResults,
	type SearchableSong
} from './search';

const song = (en: string, si = '', artist = '', lyrics: string[][] = [[]]): SearchableSong => ({
	track_name_en: en,
	track_name_si: si,
	artist_name_en: artist,
	artist_name_si: '',
	lyrics
});

/** Whether `query` finds `text` exactly, with no typo forgiven. */
const matchesExactly = (query: string, text: string) =>
	findMatch(toKey(text), createMatcher(toKey(query)))?.distance === 0;

describe('spelling pairs', () => {
	// Every confirmed spelling rule, as words written both ways.
	const pairs: [string, string][] = [
		['wisithuru', 'visithuru'], // w = v
		['sithuru', 'situru'], // th = t
		['adhare', 'adare'], // dh = d
		['shantha', 'santa'], // sh = s
		['chandra', 'candra'], // ch = c
		['bhumi', 'bumi'], // bh = b
		['khema', 'kema'], // kh = k
		['ghana', 'gana'], // gh = g
		['phala', 'pala'], // ph = p
		['sandaa', 'sanda'], // aa = a
		['geetha', 'githa'], // ee = i
		['geetha', 'getha'], // ee = e
		['hiina', 'hina'], // ii = i
		['piini', 'peni'], // ii = e
		['poojaa', 'puja'], // oo = u
		['soora', 'sora'], // oo = o
		['muuna', 'muna'], // uu = u
		['duura', 'dora'], // uu = o
		['saenda', 'senda'], // ae = e
		['saenda', 'sanda'], // ae = a
		['senda', 'sanda'], // e = a
		['kille', 'kile'], // doubled consonant
		['aththa', 'atha'], // doubled consonant
		['sanda', 'sada'], // nd = d
		['langa', 'laga'], // ng = g
		['bambara', 'babara'], // mb = b
		['jeewithe', 'zeewithe'], // j = z
		['fata', 'pata'] // f = p
	];

	it.each(pairs)('%s and %s match each other, both ways', (a, b) => {
		expect(matchesExactly(a, b)).toBe(true);
		expect(matchesExactly(b, a)).toBe(true);
	});

	it.each(pairs)('%s and %s give the same results', (a, b) => {
		const songs = [song(a), song(b), song('unrelated')];
		expect(searchSongs(a, songs)).toEqual(searchSongs(b, songs));
	});

	it.each([
		['wisithuru', 'විසිතුරු'],
		['wil thera inna oya', 'විල් තෙර ඉන්න ඔයා'],
		['bambareku anduwa', 'බඹරෙකු ඇඬුවා'],
		['sandaa ahasee', 'සැන්දෑ අහසේ'],
		['premaye', 'ප්‍රේමයේ'],
		['sinhala', 'සිංහල']
	])('Singlish %s matches Sinhala %s, both ways', (latin, sinhala) => {
		expect(matchesExactly(latin, sinhala)).toBe(true);
		expect(matchesExactly(sinhala, latin)).toBe(true);
	});

	it('ignores case and punctuation', () => {
		expect(toKey('SANDAA  AHASEE...')).toBe(toKey('sandaa ahasee'));
	});
});

/**
 * Optimal-string-alignment distance of `p` to the best substring of `t`, or
 * to the best prefix of `t` when `anchored`.
 */
const bruteForce = (
	p: string,
	t: string,
	same: (a: string, b: string) => boolean,
	anchored = false
) => {
	const m = p.length;
	const n = t.length;
	const d = Array.from({ length: m + 1 }, (_, i) =>
		Array.from({ length: n + 1 }, (_, j) => (anchored ? i + j : i))
	);
	for (let i = 1; i <= m; i++) {
		for (let j = 1; j <= n; j++) {
			const cost = same(p[i - 1], t[j - 1]) ? 0 : 1;
			d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
			if (i > 1 && j > 1 && same(p[i - 1], t[j - 2]) && same(p[i - 2], t[j - 1])) {
				d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
			}
		}
	}
	return Math.min(...d[m]);
};

describe('findMatch', () => {
	const same = (a: string, b: string) =>
		a === b || (a === 'E' && (b === 'a' || b === 'i')) || (b === 'E' && (a === 'a' || a === 'i'));

	it('agrees with a brute-force edit distance on random keys', () => {
		let seed = 42;
		const random = () => {
			seed = (seed * 1103515245 + 12345) % 2 ** 31;
			return seed / 2 ** 31;
		};
		const word = (length: number) =>
			Array.from({ length }, () => 'aiEuks '[Math.floor(random() * 7)]).join('');

		for (let round = 0; round < 3000; round++) {
			const p = word(1 + Math.floor(random() * 14));
			const t = word(Math.floor(random() * 24));
			const matcher = createMatcher(p);
			const expected = bruteForce(p, t, same);
			const match = findMatch(t, matcher);
			if (expected <= matcher.typos) {
				expect(match?.distance, `${p} in ${t}`).toBe(expected);
				const startsAt = (start: number) => bruteForce(p, t.slice(start), same, true) <= expected;
				const wordStarts = [...t].flatMap((_, i) => (i === 0 || t[i - 1] === ' ' ? [i] : []));
				expect(match?.atStart, `${p} at the start of ${t}`).toBe(startsAt(0));
				expect(match?.atWordStart, `${p} at a word start of ${t}`).toBe(wordStarts.some(startsAt));
			} else {
				expect(match, `${p} in ${t}`).toBeNull();
			}
		}
	});

	it('forgives a missing, extra, wrong or swapped letter from 5 letters', () => {
		for (const typo of ['sihnaya', 'sihinkaya', 'sihimaya', 'sihniaya']) {
			expect(findMatch(toKey('sihinaya'), createMatcher(toKey(typo)))?.distance).toBe(1);
		}
	});

	it('forgives no typo under 5 letters', () => {
		expect(findMatch(toKey('mal'), createMatcher(toKey('mak')))).toBeNull();
	});

	it('forgives two typos from 10 letters', () => {
		expect(
			findMatch(toKey('wasanthaye mal'), createMatcher(toKey('wasnthaye mla')))?.distance
		).toBe(2);
	});

	it('matches queries longer than 32 key letters exactly', () => {
		const line = 'oba dakina hamawitama mage hitha sathutin pirenawa nangiye';
		expect(findMatch(toKey(`x ${line} y`), createMatcher(toKey(line)))?.distance).toBe(0);
		expect(findMatch(toKey(line.replace('oba', 'oa')), createMatcher(toKey(line)))).toBeNull();
	});

	it('never matches across lyric lines', () => {
		expect(
			findMatch(
				buildLyricsKey(song('', '', '', [['sihina', 'raja']])),
				createMatcher('sihina raja')
			)
		).toBeNull();
	});
});

describe('ranking', () => {
	it('lists an exact match above a typo match', () => {
		const songs = [song('Sihnaya Mage'), song('Sihinayaki Oba')];
		expect(searchSongs('sihinaya', songs).title).toEqual([1, 0]);
	});

	it('lists a title starting with the search above one containing it', () => {
		const songs = [song('Kasandaa'), song('Hanthaanata Paayana Sanda'), song('Sandaa Ahasee')];
		// starts the title, then starts a word of it, then only inside a word
		expect(searchSongs('sandaa', songs).title).toEqual([2, 1, 0]);
	});

	it('lists a title starting with the search first among typo matches too', () => {
		const songs = [
			song('Kasihinayak'),
			song('Athithaya Sihinayak Pamanai'),
			song('Sihinayaki Oba')
		];
		// starts the title, then starts a word of it, then only inside a word
		expect(searchSongs('sihnaya', songs).title).toEqual([2, 1, 0]);
	});

	it('lists title matches above artist-only matches', () => {
		const songs = [song('Ran Kenda', '', 'Sanda Perera'), song('Sanda Kinduru')];
		expect(searchSongs('sanda', songs).title).toEqual([1, 0]);
	});

	it('lists a song matched by title and lyrics once, in the title results', () => {
		const songs = [
			song('Sanda', '', '', [['sanda nage']]),
			song('Other', '', '', [['sanda nage']])
		];
		expect(searchSongs('sanda', songs)).toEqual({ title: [0], lyrics: [{ index: 1, line: 0 }] });
	});

	it('points at the matching lyric line', () => {
		const songs = [song('Other', '', '', [['first line', 'second'], ['sihina raja dahane']])];
		expect(searchSongs('sihina raja', songs).lyrics).toEqual([{ index: 0, line: 2 }]);
	});

	it('returns no lyrics results while the lyrics keys are not built', () => {
		const songs = [song('Other', '', '', [['sanda']])];
		expect(searchKeys('sanda', songs.map(buildTitleKeys), null).lyrics).toEqual([]);
	});

	it('returns nothing for a search with no letters', () => {
		expect(searchSongs('...', [song('Sanda')])).toEqual({ title: [], lyrics: [] });
	});
});

describe('acceptance criteria on the corpus', () => {
	type CorpusSong = SearchableSong & { track_name_en: string };
	let songs: CorpusSong[];
	let search: (query: string) => SearchResults;

	beforeAll(() => {
		songs = JSON.parse(readFileSync('scripts/artist-cleanup/out/lyrics.json', 'utf8'));
		const titleKeys = songs.map(buildTitleKeys);
		const lyricsKeys = songs.map(buildLyricsKey);
		search = (query) => searchKeys(query, titleKeys, lyricsKeys);
	});

	const titled = (en: string) => {
		const index = songs.findIndex((s) => s.track_name_en === en);
		expect(index, en).not.toBe(-1);
		return index;
	};

	it('wisithuru and visithuru return the same songs, with sobawathe mepura in the titles', () => {
		const wisithuru = search('wisithuru');
		expect(search('visithuru')).toEqual(wisithuru);
		expect(wisithuru.title).toContain(titled('sobawathe mepura'));
	});

	it('වසන්තයේ lists the Wasanthaye songs', () => {
		const { title } = search('වසන්තයේ');
		const wasanthaye = songs.flatMap((s, i) => (/^wasanthaye/i.test(s.track_name_en) ? [i] : []));
		expect(wasanthaye.length).toBeGreaterThan(0);
		for (const index of wasanthaye) expect(title).toContain(index);
	});

	it('wil thera inna oya lists manda pama in the titles', () => {
		expect(search('wil thera inna oya').title).toContain(titled('manda pama'));
	});

	it('බඹරෙකු lists Bambareku Anduwa', () => {
		expect(search('බඹරෙකු').title).toContain(titled('Bambareku Anduwa'));
	});

	it('amaradeva lists songs credited to Amaradeva in the titles', () => {
		const { title } = search('amaradeva');
		const credited = songs.flatMap((s, i) => (/amaradeva/i.test(s.artist_name_en) ? [i] : []));
		expect(credited.length).toBeGreaterThan(0);
		for (const index of credited) expect(title).toContain(index);
	});

	it('sihina raja dahane lists Kalpana Lowa Mal Wane in the lyrics, not the titles', () => {
		const index = titled('Kalpana Lowa Mal Wane');
		const { title, lyrics } = search('sihina raja dahane');
		expect(title).not.toContain(index);
		const hit = lyrics.find((h) => h.index === index);
		expect(hit).toBeDefined();
		expect(lyricLines(songs[index])[hit!.line]).toBe('සිහින රජ දහනේ');
	});

	it.each(['sanda', 'mal', 'bambareku', 'sihina raja dahane'])(
		'%s lists no song in both sections',
		(query) => {
			const { title, lyrics } = search(query);
			const inTitles = new Set(title);
			expect(lyrics.filter((h) => inTitles.has(h.index))).toEqual([]);
			expect(new Set(title).size).toBe(title.length);
		}
	);

	it('sihnaya lists Sihinayaki Oba', () => {
		expect(search('sihnaya').title).toContain(titled('Sihinayaki Oba'));
	});

	it('sihnaya lists Sihinayaki Oba above titles that only contain it', () => {
		const { title } = search('sihnaya');
		const first = title.indexOf(titled('Sihinayaki Oba'));
		expect(first).not.toBe(-1);
		for (const en of ['Atheethaya Sihinayak Pamanai', 'Nannaadunana Sihinaya']) {
			expect(title.indexOf(titled(en)), en).toBeGreaterThan(first);
		}
	});

	it('sandaa lists Sandaa Ahasee above Hanthaanata Paayana Sanda', () => {
		const { title } = search('sandaa');
		const first = title.indexOf(titled('Sandaa Ahasee'));
		const second = title.indexOf(titled('Hanthaanata Paayana Sanda'));
		expect(first).not.toBe(-1);
		expect(second).toBeGreaterThan(first);
	});

	it('SANDAA AHASEE and sandaa ahasee give the same results', () => {
		expect(search('SANDAA AHASEE')).toEqual(search('sandaa ahasee'));
	});
});
