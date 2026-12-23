import { describe, expect, it } from 'vitest';
import {
	creditedCount,
	diffLine,
	findPages,
	indexPages,
	isTypoOf,
	pairLines,
	romanKey,
	sameArtist
} from './match.js';

/** @param {Partial<import('./sources.js').SourcePage>} fields */
const page = (fields) => ({
	url: 'https://example.com/a',
	site: 'lw',
	title_en: '',
	title_si: '',
	artists: [],
	lines: [],
	...fields
});

describe('romanKey', () => {
	it('folds Singlish spelling variants together', () => {
		expect(romanKey('Abeywardhana Balasooriya')).toBe(romanKey('Abeywardana Balasuriya'));
		expect(romanKey('Wisithuru')).toBe(romanKey('visithuru'));
	});
});

describe('sameArtist', () => {
	it('matches a name to its longer form, in Sinhala or English', () => {
		expect(sameArtist('Amaradeva', 'W. D. Amaradeva')).toBe(true);
		expect(sameArtist('අසංක ප්‍රියමන්ත', 'අසංක ප්‍රියමන්ත පීරිස්')).toBe(true);
		expect(sameArtist('Mohideen Beig', 'Ishaq Beig')).toBe(false);
	});

	it('counts how many of a song’s artists a page credits, splitting joint credits', () => {
		const artists = [
			{ name_si: 'ගුණදාස කපුගේ', name_en: 'Gunadasa Kapuge' },
			{ name_si: 'මාලනී බුලත්සිංහල', name_en: 'Malani Bulathsinhala' }
		];
		expect(creditedCount(artists, ['Gunadasa Kapuge & Malani Bulathsinhala'])).toBe(2);
		expect(creditedCount(artists, ['ගුණදාස කපුගේ | Gunadasa Kapuge'])).toBe(1);
		expect(creditedCount(artists, ['Sunil Edirisinghe'])).toBe(0);
	});
});

describe('isTypoOf', () => {
	it('takes spelling variants, a letter off and a missing joiner as typos', () => {
		expect(isTypoOf('සද', 'සඳ')).toBe(true);
		expect(isTypoOf('ප්රේම', 'ප්‍රේම')).toBe(true);
		expect(isTypoOf('තුට්න්', 'තුටින්')).toBe(true);
	});

	it('does not take a different word as a typo', () => {
		expect(isTypoOf('ආදරේ', 'සෙනෙහේ')).toBe(false);
		expect(isTypoOf('සඳ', 'සඳ')).toBe(false);
	});
});

describe('diffLine', () => {
	it('lists typos, run-together words and different wording', () => {
		expect(diffLine('සුවද දැනෙනවා', 'සුවඳ දැනෙනවා')).toEqual([
			{ from: 'සුවද', to: 'සුවඳ', kind: 'typo' }
		]);
		expect(diffLine('මගේ හදපතුලේ', 'මගේ හද පතුලේ')).toEqual([
			{ from: 'හදපතුලේ', to: 'හද පතුලේ', kind: 'split' }
		]);
		expect(diffLine('සඳ ගලා යයි', 'හිරු ගලා යයි')).toEqual([
			{ from: 'සඳ', to: 'හිරු', kind: 'wording' }
		]);
	});
});

describe('pairLines', () => {
	it('pairs each line with the source line it transcribes, or none', () => {
		expect(pairLines(['සද පායා', 'අලුත් පේළිය'], ['සඳ පායා', 'වෙනත් දෙයක්'])).toEqual([0, -1]);
	});
});

describe('findPages', () => {
	it('finds a page sharing 40% of the words, whatever its title', () => {
		const words = 'එක දෙක තුන හතර පහ හය හත අට නවය දහය'.split(' ');
		const index = indexPages([
			page({ url: 'a', lines: [words.slice(0, 6).join(' '), words.slice(6, 8).join(' ')] }),
			page({ url: 'b', lines: ['වෙනත් ගීතයක පද මෙහි ඇත ඉතින් බලන්න කියවන්න ලියන්න'] })
		]);
		const found = findPages(new Set(words), index);
		expect(found.map((f) => f.page.url)).toEqual(['a']);
	});
});
