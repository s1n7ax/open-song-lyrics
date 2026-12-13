import type { Song, SongArtist } from '../../state/songs.svelte';

/** Lines that name a song's singer, composer or lyricist, e.g. `ගායනය: …`, `තනුව - …`. */
const CREDIT_LINE = /^\s*(ගායනය|තනුව|ගී\s*පද|පද\s*රචනය|පද|සංගීතය|රචනය)\s*[:：\-–]/;

export const isCreditLine = (line: string) => CREDIT_LINE.test(line);

/** The first `count` lyric lines, skipping credit lines and blank lines. */
export const lyricsPreview = (song: Song, count = 2): string[] => {
	const lines: string[] = [];
	for (const section of song.lyrics) {
		for (const line of section) {
			if (line.trim() === '' || isCreditLine(line)) continue;
			lines.push(line);
			if (lines.length === count) return lines;
		}
	}
	return lines;
};

/** The song's artists, minus `except` (the artist whose page lists the song). */
export const cardArtists = (song: Song, except?: string): SongArtist[] => {
	const artists = song.artists ?? [{ name_si: song.artist_name_si, name_en: song.artist_name_en }];
	return artists.filter((a) => a.name_si !== '' && a.name_si !== except);
};
