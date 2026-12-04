import { describe, expect, it } from 'vitest';
import type { Song, SongArtist } from '../../state/songs.svelte';
import {
	artistHash,
	filterArtists,
	groupArtists,
	hasArtistLists,
	parseArtistHash
} from './artists';

const song = (title: string, artists?: SongArtist[]): Song => ({
	track_id: '1',
	track_name_en: title,
	track_name_si: title,
	track_rating: 0,
	album_name_en: '',
	album_name_si: '',
	artist_name_en: '',
	artist_name_si: '',
	artist_rating: '',
	lyrics: [[]],
	artists
});

const sunil = { name_si: 'සුනිල් එදිරිසිංහ', name_en: 'Sunil Edirisinghe' };
const rookantha = { name_si: 'රූකාන්ත ගුණතිලක', name_en: 'Rookantha Gunathilake' };
const chandralekha = { name_si: 'චන්ද්‍රලේකා පෙරේරා', name_en: 'Chandralekha Perera' };
const bns = { name_si: 'භාතිය සහ සන්තුෂ්', name_en: 'Bathiya & Santhush' };
const bathiya = { name_si: 'භාතිය', name_en: 'Bathiya' };

describe('groupArtists', () => {
	it('lists each artist once, most songs first', () => {
		const artists = groupArtists([
			song('ක', [rookantha]),
			song('ඛ', [sunil]),
			song('ග', [sunil]),
			song('ඝ', [sunil])
		]);
		expect(artists.map((a) => [a.name_si, a.songs.length])).toEqual([
			[sunil.name_si, 3],
			[rookantha.name_si, 1]
		]);
	});

	it('lists a duet under each of its artists', () => {
		const duet = song('ද', [chandralekha, rookantha]);
		const solo = song('ක', [rookantha]);
		const artists = groupArtists([duet, solo]);
		const find = (name: string) => artists.find((a) => a.name_si === name)!;
		expect(find(rookantha.name_si).songs).toEqual([solo, duet]);
		expect(find(chandralekha.name_si).songs).toEqual([duet]);
	});

	it('keeps an act separate from its members', () => {
		const artists = groupArtists([song('ක', [bns]), song('ඛ', [bathiya])]);
		expect(artists.map((a) => a.name_en).sort()).toEqual(['Bathiya', 'Bathiya & Santhush']);
	});

	it('orders ties by Sinhala name and songs by Sinhala title', () => {
		const artists = groupArtists([
			song('ම', [sunil]),
			song('ක', [sunil]),
			song('ට', [chandralekha]),
			song('ප', [chandralekha])
		]);
		expect(artists.map((a) => a.name_si)).toEqual([chandralekha.name_si, sunil.name_si]);
		expect(artists[1].songs.map((s) => s.track_name_si)).toEqual(['ක', 'ම']);
	});

	it('puts songs with no artists under nobody and counts a repeated artist once', () => {
		const artists = groupArtists([song('ක', []), song('ඛ'), song('ග', [sunil, sunil])]);
		expect(artists).toHaveLength(1);
		expect(artists[0].songs).toHaveLength(1);
	});
});

describe('filterArtists', () => {
	const artists = groupArtists([song('ක', [sunil]), song('ඛ', [rookantha])]);

	it('matches English names ignoring case', () => {
		expect(filterArtists(artists, ' SUNIL ').map((a) => a.name_si)).toEqual([sunil.name_si]);
	});

	it('matches Sinhala names', () => {
		expect(filterArtists(artists, 'සුනිල්').map((a) => a.name_si)).toEqual([sunil.name_si]);
	});

	it('returns everyone for an empty query and nobody for no match', () => {
		expect(filterArtists(artists, '  ')).toHaveLength(2);
		expect(filterArtists(artists, 'nobody')).toEqual([]);
	});
});

describe('hasArtistLists', () => {
	it('is false for songs downloaded before the corpus had artist lists', () => {
		expect(hasArtistLists([song('ක'), song('ඛ')])).toBe(false);
		expect(hasArtistLists([song('ක', [])])).toBe(true);
	});
});

describe('artist hash', () => {
	it('round-trips a Sinhala name', () => {
		const hash = artistHash(chandralekha.name_si);
		expect(hash.startsWith('#artist=')).toBe(true);
		expect(parseArtistHash(hash)).toBe(chandralekha.name_si);
	});

	it('round-trips names with reserved characters', () => {
		expect(parseArtistHash(artistHash('A & B / C'))).toBe('A & B / C');
	});

	it('rejects other hashes and malformed encodings', () => {
		expect(parseArtistHash('#artists')).toBeNull();
		expect(parseArtistHash('#download')).toBeNull();
		expect(parseArtistHash('#artist=%E0')).toBeNull();
	});
});
