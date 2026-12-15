import { describe, expect, it } from 'vitest';
import type { Song } from '../../state/songs.svelte';
import {
	addSong,
	fileName,
	FAVORITES_ID,
	hasSong,
	mergePlaylists,
	moveSong,
	nameProblem,
	newFavorites,
	parseFile,
	parsePlaylistHash,
	PlaylistFileError,
	playlistHash,
	removeSongAt,
	savedKey,
	songKey,
	songsByKey,
	sortPlaylists,
	toFile,
	toggleSong,
	toSaved,
	type Playlist
} from './playlists';

const song = (title: string, artists: string[] = ['අමරදේව'], extra: Partial<Song> = {}): Song => ({
	track_id: '1',
	track_name_en: title + ' (en)',
	track_name_si: title,
	track_rating: 0,
	album_name_en: '',
	album_name_si: '',
	artist_name_en: '',
	artist_name_si: artists.join(' සමග '),
	artist_rating: '',
	artists: artists.map((name_si) => ({ name_si, name_en: name_si })),
	lyrics: [['line']],
	...extra
});

const playlist = (name: string, songs: Song[] = [], createdAt = 1): Playlist => ({
	id: name.toLowerCase(),
	name,
	songs: songs.map(toSaved),
	createdAt
});

const titles = (p: Playlist) => p.songs.map((s) => s.title_si);

describe('songKey', () => {
	it('recognises a song by its Sinhala title and artists, ignoring spacing and artist order', () => {
		expect(songKey(song(' සඳ  එළිය ', ['ක', 'ඛ']))).toBe(songKey(song('සඳ එළිය', ['ඛ', 'ක'])));
	});

	it('tells songs apart by title or by artists', () => {
		expect(songKey(song('සඳ'))).not.toBe(songKey(song('හිරු')));
		expect(songKey(song('සඳ', ['ක']))).not.toBe(songKey(song('සඳ', ['ඛ'])));
	});

	it('uses the credit for songs downloaded before the corpus had artist lists', () => {
		const old = song('සඳ', ['ක'], { artists: undefined, artist_name_si: 'ක' });
		expect(songKey(old)).toBe(songKey(song('සඳ', ['ක'])));
	});
});

describe('changing a playlist', () => {
	const a = song('අ');
	const b = song('ආ');
	const c = song('ඇ');

	it('adds a song at the end, at most once', () => {
		const once = addSong(playlist('P', [a]), b);
		expect(titles(once)).toEqual(['අ', 'ආ']);
		expect(addSong(once, b)).toBe(once);
		expect(hasSong(once, b)).toBe(true);
	});

	it('toggles a song in and out (the Favorite button)', () => {
		const on = toggleSong(newFavorites(), a);
		expect(hasSong(on, a)).toBe(true);
		expect(hasSong(toggleSong(on, a), a)).toBe(false);
	});

	it('removes only the song at the index', () => {
		expect(titles(removeSongAt(playlist('P', [a, b, c]), 1))).toEqual(['අ', 'ඇ']);
	});

	it('moves a song to another position, down or up', () => {
		const p = playlist('P', [a, b, c]);
		expect(titles(moveSong(p, 0, 2))).toEqual(['ආ', 'ඇ', 'අ']);
		expect(titles(moveSong(p, 2, 0))).toEqual(['ඇ', 'අ', 'ආ']);
	});

	it('ignores moves out of range', () => {
		const p = playlist('P', [a, b]);
		expect(moveSong(p, 0, 2)).toBe(p);
		expect(moveSong(p, -1, 0)).toBe(p);
	});

	it('never changes the playlist it was given', () => {
		const p = playlist('P', [a, b]);
		moveSong(p, 0, 1);
		toggleSong(p, a);
		addSong(p, c);
		removeSongAt(p, 0);
		expect(titles(p)).toEqual(['අ', 'ආ']);
	});
});

describe('nameProblem', () => {
	const all = [newFavorites(), playlist('Wedding')];

	it('refuses an empty name and a name already used, ignoring case and spacing', () => {
		expect(nameProblem('  ', all)).toMatch(/Type a name/);
		expect(nameProblem(' wedding ', all)).toMatch(/already exists/);
		expect(nameProblem('favorites', all)).toMatch(/already exists/);
		expect(nameProblem('Party', all)).toBeNull();
	});

	it('lets a playlist keep its own name when it is renamed', () => {
		expect(nameProblem('WEDDING', all, 'wedding')).toBeNull();
	});
});

it('lists Favorites first, then the other playlists oldest first', () => {
	const sorted = sortPlaylists([playlist('B', [], 20), playlist('A', [], 10), newFavorites()]);
	expect(sorted.map((p) => p.id)).toEqual([FAVORITES_ID, 'a', 'b']);
});

it('finds the song a saved song stands for, and none when the corpus lost it', () => {
	const kept = song('අ');
	const byKey = songsByKey([kept, song('ආ')]);
	const saved = playlist('P', [kept, song('gone')]).songs;
	expect(byKey.get(songKey(kept))).toBe(kept);
	expect(saved.map((s) => byKey.get(savedKey(s)))).toEqual([kept, undefined]);
});

it('round-trips a playlist address, including ids that need escaping', () => {
	expect(parsePlaylistHash(playlistHash('a b/c'))).toBe('a b/c');
	expect(parsePlaylistHash('#playlists')).toBeNull();
	expect(parsePlaylistHash('#playlist=%E0%A')).toBeNull();
});

describe('the playlist file', () => {
	const now = new Date(2026, 11, 5, 10, 30);
	const favorites = { ...newFavorites(), songs: [song('අ'), song('ආ')].map(toSaved) };
	const wedding = playlist('Wedding', [song('ඉ'), song('ඊ'), song('උ')], 5);
	const text = JSON.stringify(toFile([wedding, favorites], now));

	it('is named by the date', () => {
		expect(fileName(now)).toBe('open-song-lyrics-playlists-2026-12-05.json');
	});

	it('holds every playlist and its songs in order', () => {
		expect(parseFile(text)).toEqual([favorites, wedding]);
	});

	it('imported where there are no playlists, recreates them all in the same order', () => {
		let n = 0;
		const changed = mergePlaylists([newFavorites()], parseFile(text), () => `new-${++n}`, 100);
		const all = sortPlaylists(changed);
		expect(all.map((p) => p.name)).toEqual(['Favorites', 'Wedding']);
		expect(all.map(titles)).toEqual([titles(favorites), titles(wedding)]);
		expect(all[1].id).toBe('new-1');
	});

	it('imported where playlists exist, adds to them and loses nothing', () => {
		const deviceFavorites = { ...newFavorites(), songs: [song('ආ'), song('එ')].map(toSaved) };
		const deviceWedding = { ...playlist('wedding ', [song('ඌ')]), id: 'w' };
		const party = playlist('Party', [song('ඔ')]);
		const changed = mergePlaylists(
			[deviceFavorites, deviceWedding, party],
			parseFile(text),
			() => 'x',
			100
		);
		const byId = new Map(changed.map((p) => [p.id, p]));
		// Songs already there keep their place; the file's other songs follow, in its order.
		expect(titles(byId.get(FAVORITES_ID)!)).toEqual(['ආ', 'එ', 'අ']);
		expect(titles(byId.get('w')!)).toEqual(['ඌ', 'ඉ', 'ඊ', 'උ']);
		expect(byId.has('party')).toBe(false);
		expect(changed).toHaveLength(2);
		// The device's playlists themselves are untouched.
		expect(titles(deviceFavorites)).toEqual(['ආ', 'එ']);
	});

	it('importing the same file twice adds nothing the second time', () => {
		const first = sortPlaylists(mergePlaylists([newFavorites()], parseFile(text), () => 'n', 1));
		expect(mergePlaylists(first, parseFile(text), () => 'm', 2)).toEqual([]);
	});

	it.each([
		['broken JSON', '{"format":'],
		['another JSON file', '{"songs": []}'],
		['a JSON list', '[]'],
		['no playlists', JSON.stringify({ format: 'open-song-lyrics-playlists', version: 1 })],
		[
			'a playlist without a name',
			JSON.stringify({ ...toFile([], now), playlists: [{ id: 'x', songs: [] }] })
		],
		[
			'a song without a title',
			JSON.stringify({
				...toFile([], now),
				playlists: [{ id: 'x', name: 'X', songs: [{ artists: [] }] }]
			})
		]
	])('refuses %s', (_, bad) => {
		expect(() => parseFile(bad)).toThrow(PlaylistFileError);
		expect(() => parseFile(bad)).toThrow(/not a playlist file/);
	});

	it('refuses a file from a newer version of the app, saying so', () => {
		const newer = JSON.stringify({ ...toFile([], now), version: 2 });
		expect(() => parseFile(newer)).toThrow(/newer version/);
	});
});
