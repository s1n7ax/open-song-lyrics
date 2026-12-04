import { describe, expect, it } from 'vitest';
import { joinCredit, normalizeName, splitCredit } from './credit.js';

describe('splitCredit', () => {
	it('splits a duet joined by සහ', () => {
		expect(splitCredit('අජිත් බණ්ඩාර සහ ශිහාන් මිහිරංග')).toEqual({
			names: ['අජිත් බණ්ඩාර', 'ශිහාන් මිහිරංග'],
			separators: ['and']
		});
	});

	it('keeps names that contain සහ as part of a word', () => {
		expect(splitCredit('අසංක සහබන්දු').names).toEqual(['අසංක සහබන්දු']);
		expect(splitCredit('සහනේ ළිඞ්').names).toEqual(['සහනේ ළිඞ්']);
	});

	it.each([
		['A feat. B', 'feat'],
		['A feat B', 'feat'],
		['A ft. B', 'feat'],
		['A Ft B', 'feat'],
		['A ft: B', 'feat'],
		['A ෆ්ට්. B', 'feat'],
		['A සමග B', 'with'],
		['A with B', 'with'],
		['A & B', 'and'],
		['A and B', 'and'],
		['A හා B', 'and'],
		['A,B', 'comma'],
		['A / B', 'slash'],
		['A x B', 'x'],
		['A X B', 'x']
	])('splits "%s" at a %s separator', (credit, kind) => {
		expect(splitCredit(credit)).toEqual({ names: ['A', 'B'], separators: [kind] });
	});

	it('splits credits with several separators', () => {
		expect(splitCredit('අමල් feat. සමිත සහ ශානිකා මදුමාලි')).toEqual({
			names: ['අමල්', 'සමිත', 'ශානිකා මදුමාලි'],
			separators: ['feat', 'and']
		});
	});

	it('keeps unsplittable names whole, also inside a longer credit', () => {
		const act = 'භාතිය සහ සන්තුෂ්';
		expect(splitCredit(act, [act]).names).toEqual([act]);
		expect(splitCredit(`${act} feat. රන්ධීර්`, [act])).toEqual({
			names: [act, 'රන්ධීර්'],
			separators: ['feat']
		});
	});

	it('does not split initials', () => {
		expect(splitCredit('ඩබ්ලිව්. ඩී. අමරදේව').names).toEqual(['ඩබ්ලිව්. ඩී. අමරදේව']);
	});

	it('drops empty names', () => {
		expect(splitCredit(' , A ,, B ')).toEqual({ names: ['A', 'B'], separators: ['comma'] });
	});
});

describe('normalizeName', () => {
	it('collapses spaces and composes vowel signs', () => {
		expect(normalizeName('  මංගල  ඩෙනෙක්ස් ')).toBe('මංගල ඩෙනෙක්ස්');
		// `ො` written as `ෙ` + `ා`
		expect(normalizeName('රොම')).toBe('රොම');
	});
});

describe('joinCredit', () => {
	it('writes each separator in one form per language', () => {
		const names = ['A', 'B', 'C'];
		expect(joinCredit(names, ['feat', 'and'], 'si')).toBe('A feat. B සහ C');
		expect(joinCredit(names, ['feat', 'and'], 'en')).toBe('A feat. B & C');
		expect(joinCredit(names, ['with', 'comma'], 'en')).toBe('A with B, C');
	});

	it('splits back into the same names and separators', () => {
		const credit = splitCredit('A ft: B,C / D හා E');
		const joined = joinCredit(credit.names, credit.separators, 'si');
		expect(splitCredit(joined)).toEqual(credit);
		expect(joinCredit(credit.names, credit.separators, 'si')).toBe(joined);
	});
});
