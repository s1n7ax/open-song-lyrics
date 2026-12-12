import { describe, expect, it } from 'vitest';
import {
	articleUrl,
	chunks,
	isMatch,
	isPhoto,
	isSriLankanMusician,
	plainText,
	songArtists,
	toPicture,
	withoutQuery
} from './lookup.js';

/** @param {Partial<import('./lookup.js').Candidate>} [fields] */
const candidate = (fields = {}) => ({
	wiki: /** @type {'en' | 'si'} */ ('en'),
	title: 'Nanda Malini',
	image: 'Nanda_Malini.jpg',
	description: 'Sri Lankan musician (1943–2026)',
	disambiguation: false,
	...fields
});

describe('isSriLankanMusician', () => {
	it.each([
		'Sri Lankan musician (1943–2026)',
		'Sri Lankan singer',
		'Sri Lankan musical duo',
		'Sri Lankan songstress and actress',
		'Sri Lankan composer and violinist',
		'Sri Lankan rock band',
		'Sri Lanka music group'
	])('accepts %s', (description) => {
		expect(isSriLankanMusician(description)).toBe(true);
	});

	it.each([
		'System of stars and interstellar matter',
		'Roman emperor from AD 54 to 68',
		'Molecule that carries genetic information',
		'Sri Lankan politician (born 1967)',
		'Former Sri Lankan cricketer',
		'Indian singer (1935 - 2004)',
		'Musical artist',
		'Sri Lankan writer',
		undefined
	])('rejects %s', (description) => {
		expect(isSriLankanMusician(description)).toBe(false);
	});
});

describe('isPhoto', () => {
	it.each(['Nanda_Malini.jpg', 'Ranidu_Lankage.png', 'A.JPEG'])('accepts %s', (file) => {
		expect(isPhoto(file)).toBe(true);
	});

	it.each([
		'Signature_of_H._R._Jothipala.svg',
		'Signature_of_X.png',
		'Band_logo.jpg',
		'X.svg',
		'X.ogg',
		undefined
	])('rejects %s', (file) => {
		expect(isPhoto(file)).toBe(false);
	});
});

describe('isMatch', () => {
	it('accepts a musician article with a free image', () => {
		expect(isMatch(candidate())).toBe(true);
	});

	it('rejects an article without a free image', () => {
		expect(isMatch(candidate({ image: undefined }))).toBe(false);
	});

	it('rejects an article that leads with a signature', () => {
		expect(isMatch(candidate({ image: 'Signature_of_Milton_Mallawarachchi.svg' }))).toBe(false);
	});

	it('rejects a disambiguation page', () => {
		expect(isMatch(candidate({ disambiguation: true }))).toBe(false);
	});

	it('rejects an unrelated article', () => {
		expect(
			isMatch(
				candidate({ title: 'Galaxy', description: 'System of stars and interstellar matter' })
			)
		).toBe(false);
	});
});

describe('songArtists', () => {
	it('lists each artist once and skips songs without artists', () => {
		const a = { name_si: 'අ', name_en: 'A' };
		const b = { name_si: 'බ', name_en: 'B' };
		expect(songArtists([{ artists: [a, b] }, { artists: [a] }, { artists: [] }, {}])).toEqual([
			a,
			b
		]);
	});
});

describe('plainText', () => {
	it('drops tags and decodes entities', () => {
		expect(plainText('<a href="//commons.wikimedia.org/wiki/User:X">X &amp; Y</a>')).toBe('X & Y');
		expect(plainText('A<br>B &#39;C&#x27;')).toBe("A, B 'C'");
		expect(plainText(undefined)).toBe('');
	});
});

describe('toPicture', () => {
	const artist = { name_si: 'නන්දා මාලනී', name_en: 'Nanda Malani' };
	const file = {
		small:
			'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/A.jpg/120px-A.jpg?utm_source=x',
		large:
			'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/A.jpg/330px-A.jpg?utm_source=x',
		source: 'https://commons.wikimedia.org/wiki/File:A.jpg',
		artist: '<a href="x">Mr Anuradha Ratnaweera</a>',
		licence: 'CC BY-SA 2.0'
	};

	it('builds the list entry', () => {
		expect(toPicture(artist, candidate({ wiki: 'si', title: 'නන්දා මාලනී' }), file)).toEqual({
			name_si: 'නන්දා මාලනී',
			name_en: 'Nanda Malani',
			page: articleUrl('si', 'නන්දා මාලනී'),
			small: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/A.jpg/120px-A.jpg',
			large: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/A.jpg/330px-A.jpg',
			author: 'Mr Anuradha Ratnaweera',
			licence: 'CC BY-SA 2.0',
			source: 'https://commons.wikimedia.org/wiki/File:A.jpg'
		});
	});

	it('names an unknown author', () => {
		expect(toPicture(artist, candidate(), { ...file, artist: undefined })?.author).toBe(
			'Unknown author'
		);
	});

	it('drops a picture without a licence', () => {
		expect(toPicture(artist, candidate(), { ...file, licence: undefined })).toBeNull();
	});
});

describe('helpers', () => {
	it('strips the query from a URL', () => {
		expect(withoutQuery('https://a.org/b.jpg?utm=1')).toBe('https://a.org/b.jpg');
	});

	it('writes an article address', () => {
		expect(articleUrl('en', 'Bathiya and Santhush')).toBe(
			'https://en.wikipedia.org/wiki/Bathiya_and_Santhush'
		);
	});

	it('splits a list into chunks', () => {
		expect(chunks([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
	});
});
