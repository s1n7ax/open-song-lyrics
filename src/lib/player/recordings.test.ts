import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { songKey } from '$lib/playlists/playlists';
import type { Song } from '../../state/songs.svelte';
import { formatTime, loadRecordings, recordingOf, youTubeSearchUrl } from './recordings';
import { isYouTube } from './youtube';

const songs: Song[] = JSON.parse(readFileSync('static/lyrics.json', 'utf8'));

describe('formatTime', () => {
	it('writes minutes and seconds, and hours only when there are any', () => {
		expect(formatTime(0)).toBe('0:00');
		expect(formatTime(67.9)).toBe('1:07');
		expect(formatTime(600)).toBe('10:00');
		expect(formatTime(3723)).toBe('1:02:03');
	});
});

describe('youTubeSearchUrl', () => {
	it("searches for the song's title and every artist", () => {
		const song = songs.find((song) => song.artists!.length > 1)!;
		const url = new URL(youTubeSearchUrl(song));
		expect(url.origin + url.pathname).toBe('https://www.youtube.com/results');
		expect(url.searchParams.get('search_query')).toBe(
			[song.track_name_si, ...song.artists!.map((a) => a.name_si)].join(' ')
		);
	});
});

describe('isYouTube', () => {
	it("accepts YouTube's hosts only", () => {
		expect(isYouTube(new URL('https://www.youtube.com/iframe_api'))).toBe(true);
		expect(isYouTube(new URL('https://i.ytimg.com/vi/x/default.jpg'))).toBe(true);
		expect(isYouTube(new URL('https://notyoutube.com/'))).toBe(false);
		expect(isYouTube(new URL('https://youtube.com.example.org/'))).toBe(false);
	});
});

describe('the recordings', async () => {
	const recordings = await loadRecordings();
	const count = new Map<string, number>();
	for (const song of songs) count.set(songKey(song), (count.get(songKey(song)) ?? 0) + 1);

	it('each belong to exactly one song', () => {
		// Songs that share a title and artists cannot be told apart, so neither gets a recording.
		expect(Object.keys(recordings).filter((key) => count.get(key) !== 1)).toEqual([]);
	});

	it('are all YouTube video ids', () => {
		expect(Object.values(recordings).filter((id) => !/^[\w-]{11}$/.test(id))).toEqual([]);
	});

	it('are found by song', () => {
		const song = songs.find((song) => songKey(song) in recordings)!;
		expect(recordingOf(recordings, song)).toBe(recordings[songKey(song)]);
	});

	it('cover at least the starter set', () => {
		expect(Object.keys(recordings).length).toBeGreaterThanOrEqual(50);
	});
});
