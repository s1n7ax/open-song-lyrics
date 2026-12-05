import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkCorpus, formatResult } from './check.js';

const here = dirname(fileURLToPath(import.meta.url));

/** @param {Record<string, unknown>} [fields] */
const song = (fields = {}) => ({
	track_id: 1,
	track_name_en: 'Bambareku Anduwa',
	track_name_si: 'බඹරෙකු ඇඬුවා',
	artist_name_en: 'Victor Ratnayake',
	artist_name_si: 'වික්ටර් රත්නායක',
	artists: [{ name_si: 'වික්ටර් රත්නායක', name_en: 'Victor Ratnayake' }],
	lyrics: [['පළමු පේළිය', 'දෙවන පේළිය']],
	...fields
});

/**
 * A song without one field.
 *
 * @param {string} field
 */
const without = (field) => {
	/** @type {Record<string, unknown>} */
	const copy = song();
	delete copy[field];
	return copy;
};

describe('checkCorpus', () => {
	it('passes good songs', () => {
		expect(checkCorpus([song(), song({ artists: [] })])).toEqual({ songs: 2, problems: [] });
	});

	it('accepts null where the app falls back to an empty string', () => {
		const result = checkCorpus([
			song({ track_name_en: null, artist_name_en: null, artist_name_si: null })
		]);
		expect(result.problems).toEqual([]);
	});

	it('ignores fields the app never reads', () => {
		const result = checkCorpus([song({ track_id: undefined, album_name_si: 3, track_rating: {} })]);
		expect(result.problems).toEqual([]);
	});

	it('counts the songs with no artists list and names the first', () => {
		const result = checkCorpus([
			song(),
			without('artists'),
			{ ...without('artists'), track_name_si: 'දෙවැන්න' }
		]);
		expect(result).toEqual({
			songs: 3,
			problems: [{ field: 'artists', what: 'missing', count: 2, index: 1, title: 'බඹරෙකු ඇඬුවා' }]
		});
	});

	it.each([
		['track_name_si', 'missing'],
		['track_name_en', 'missing'],
		['artist_name_si', 'missing'],
		['artist_name_en', 'missing'],
		['lyrics', 'missing'],
		['artists', 'missing']
	])('fails a song without %s', (field, what) => {
		expect(checkCorpus([song(), without(field)]).problems).toMatchObject([
			{ field, what, count: 1, index: 1 }
		]);
	});

	it.each([
		[{ track_name_si: null }, 'track_name_si', 'null, not a string'],
		[{ artist_name_en: 7 }, 'artist_name_en', 'number, not a string'],
		[{ artists: 'වික්ටර්' }, 'artists', 'string, not a list'],
		[{ artists: null }, 'artists', 'null, not a list'],
		[{ artists: ['වික්ටර්'] }, 'artists[]', 'string, not an object'],
		[{ artists: [{ name_en: 'Victor' }] }, 'artists[].name_si', 'missing'],
		[{ artists: [{ name_si: ' ', name_en: 'Victor' }] }, 'artists[].name_si', 'empty'],
		[
			{ artists: [{ name_si: 'වික්ටර්', name_en: null }] },
			'artists[].name_en',
			'null, not a string'
		],
		[{ lyrics: 'පේළිය' }, 'lyrics', 'string, not a list'],
		[{ lyrics: ['පේළිය'] }, 'lyrics[]', 'a section that is not a list of lines'],
		[{ lyrics: [['පේළිය', 3]] }, 'lyrics[][]', 'a line that is not a string']
	])('fails a song with %o', (fields, field, what) => {
		expect(checkCorpus([song(fields)]).problems).toMatchObject([{ field, what, count: 1 }]);
	});

	it('counts a song once per problem, however many of its artists have it', () => {
		const artists = [{ name_si: 'අ' }, { name_si: 'ආ' }];
		expect(checkCorpus([song({ artists })]).problems).toMatchObject([
			{ field: 'artists[].name_en', count: 1 }
		]);
	});

	it('fails a song that is not an object', () => {
		expect(checkCorpus([song(), null]).problems).toEqual([
			{ field: '(song)', what: 'null, not an object', count: 1, index: 1, title: '(no title)' }
		]);
	});

	it('fails a corpus that is not a list, or is empty', () => {
		expect(checkCorpus({ songs: [] }).problems).toMatchObject([
			{ field: '(top level)', what: 'object, not a list of songs' }
		]);
		expect(checkCorpus([]).problems).toMatchObject([{ field: '(top level)', what: 'no songs' }]);
	});

	it('passes the cleaned file that goes into the corpus', () => {
		const corpus = JSON.parse(readFileSync(join(here, '../song-dedup/out/lyrics.json'), 'utf8'));
		const result = checkCorpus(corpus);
		expect(result.problems).toEqual([]);
		expect(result.songs).toBeGreaterThan(5000);
	});
});

describe('formatResult', () => {
	it('names the field, how many songs, and an example song', () => {
		const corpus = [without('artists'), without('artists')];
		expect(formatResult(checkCorpus(corpus), 'lyrics.json')).toBe(
			[
				'lyrics.json: the corpus is missing what the app needs',
				'- artists: missing in 2 of 2 songs (0 of 2 have it right), e.g. song #0 "බඹරෙකු ඇඬුවා"'
			].join('\n')
		);
	});

	it('says when the corpus is good', () => {
		expect(formatResult(checkCorpus([song()]), 'lyrics.json')).toBe(
			'lyrics.json: 1 songs, every field the app reads is good'
		);
	});

	it('shows a top-level problem without counts', () => {
		expect(formatResult(checkCorpus([]), 'lyrics.json')).toBe(
			'lyrics.json: the corpus is missing what the app needs\n- (top level): no songs'
		);
	});
});
