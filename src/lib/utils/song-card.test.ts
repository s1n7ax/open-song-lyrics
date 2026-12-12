import { describe, expect, it } from 'vitest';
import { cardArtists, lyricsPreview } from './song-card';
import type { Song } from '../../state/songs.svelte';

const song = (lyrics: string[][], artists?: Song['artists']) =>
	({ lyrics, artists, artist_name_si: 'x', artist_name_en: 'x' }) as Song;

describe('lyricsPreview', () => {
	it('skips credit lines', () => {
		expect(lyricsPreview(song([['ගායනය: අ', 'තනුව: ආ', 'ගී පද: ඉ', 'one', 'two', 'three']]))).toEqual([
			'one',
			'two'
		]);
	});
	it('continues into the next section', () => {
		expect(lyricsPreview(song([['තනුව - අ'], ['one'], ['two']]))).toEqual(['one', 'two']);
	});
	it('keeps lyric lines that only start with a credit word', () => {
		expect(lyricsPreview(song([['තනුව අහිමි පෙම් කවියකි', 'two']]))).toEqual([
			'තනුව අහිමි පෙම් කවියකි',
			'two'
		]);
	});
});

describe('cardArtists', () => {
	const a = { name_si: 'අ', name_en: 'a' };
	const b = { name_si: 'ආ', name_en: 'b' };
	it('drops the page artist', () => {
		expect(cardArtists(song([], [a, b]), 'අ')).toEqual([b]);
		expect(cardArtists(song([], [a]), 'අ')).toEqual([]);
	});
});
