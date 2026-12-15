import type { Song } from '../../state/songs.svelte';

/**
 * A song saved in a playlist. It keeps the song's Sinhala title and artists, which recognise it
 * in the corpus (the corpus has no permanent song id), and its English title, so a song the
 * corpus no longer has can still be shown. Lyrics always come from the corpus.
 */
export interface SavedSong {
	title_si: string;
	title_en: string;
	/** The Sinhala names of the song's artists, as the corpus lists them. */
	artists: string[];
}

export interface Playlist {
	id: string;
	name: string;
	/** In the order the user set. */
	songs: SavedSong[];
	/** Milliseconds since 1970; playlists are listed oldest first, after Favorites. */
	createdAt: number;
}

export const FAVORITES_ID = 'favorites';
export const FAVORITES_NAME = 'Favorites';

export const newFavorites = (): Playlist => ({
	id: FAVORITES_ID,
	name: FAVORITES_NAME,
	songs: [],
	createdAt: 0
});

const normalize = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim();

/** The Sinhala names of a song's artists; the credit for songs downloaded before artist lists. */
const artistNames = (song: Song) =>
	song.artists ? song.artists.map((a) => a.name_si) : [song.artist_name_si].filter(Boolean);

/**
 * What recognises a song: its Sinhala title and its artists, whatever their order. Two
 * different songs with the same title and artists cannot be told apart.
 */
const keyOf = (titleSi: string, artists: string[]) =>
	[normalize(titleSi), ...artists.map(normalize).sort()].join('\n');

export const songKey = (song: Song) => keyOf(song.track_name_si, artistNames(song));
export const savedKey = (saved: SavedSong) => keyOf(saved.title_si, saved.artists);

export const toSaved = (song: Song): SavedSong => ({
	title_si: song.track_name_si,
	title_en: song.track_name_en ?? '',
	artists: artistNames(song)
});

/** The corpus's songs by key, to open saved songs and spot unavailable ones. */
export const songsByKey = (songs: Song[]) => {
	const map = new Map<string, Song>();
	for (const song of songs) {
		const key = songKey(song);
		if (!map.has(key)) map.set(key, song);
	}
	return map;
};

export const hasSong = (playlist: Playlist, song: Song) => {
	const key = songKey(song);
	return playlist.songs.some((saved) => savedKey(saved) === key);
};

/** The playlist with the song added at the end; unchanged when the song is already in it. */
export const addSong = (playlist: Playlist, song: Song): Playlist =>
	hasSong(playlist, song) ? playlist : { ...playlist, songs: [...playlist.songs, toSaved(song)] };

/** The playlist with the song taken out, or added at the end when it was not in it. */
export const toggleSong = (playlist: Playlist, song: Song): Playlist => {
	const key = songKey(song);
	return hasSong(playlist, song)
		? { ...playlist, songs: playlist.songs.filter((saved) => savedKey(saved) !== key) }
		: addSong(playlist, song);
};

export const removeSongAt = (playlist: Playlist, index: number): Playlist => ({
	...playlist,
	songs: playlist.songs.filter((_, i) => i !== index)
});

/** The playlist with the song at `from` moved to `to`; unchanged when either is out of range. */
export const moveSong = (playlist: Playlist, from: number, to: number): Playlist => {
	const n = playlist.songs.length;
	if (from === to || from < 0 || to < 0 || from >= n || to >= n) return playlist;
	const songs = [...playlist.songs];
	const [moved] = songs.splice(from, 1);
	songs.splice(to, 0, moved);
	return { ...playlist, songs };
};

/** Names are compared ignoring case and spacing, so "Wedding" and " wedding " are one name. */
export const sameName = (a: string, b: string) =>
	normalize(a).toLocaleLowerCase() === normalize(b).toLocaleLowerCase();

/**
 * Why a playlist cannot have this name, or null when it can. `except` is the playlist being
 * renamed, which may keep its own name.
 */
export const nameProblem = (name: string, playlists: Playlist[], except?: string) => {
	if (normalize(name) === '') return 'Type a name for the playlist.';
	if (playlists.some((p) => p.id !== except && sameName(p.name, name)))
		return 'A playlist with this name already exists.';
	return null;
};

export const cleanName = normalize;

/** Favorites first, then the user's playlists, oldest first. */
export const sortPlaylists = (playlists: Playlist[]) =>
	[...playlists].sort(
		(a, b) =>
			Number(b.id === FAVORITES_ID) - Number(a.id === FAVORITES_ID) || a.createdAt - b.createdAt
	);

/** "1 song", "12 songs". */
export const playlistSongCount = (playlist: Playlist) =>
	`${playlist.songs.length} ${playlist.songs.length === 1 ? 'song' : 'songs'}`;

// ---------------------------------------------------------------------------------------------
// Addresses (ADR 0003)

export const PLAYLISTS_HASH = '#playlists';
const PLAYLIST_HASH_PREFIX = '#playlist=';

export const playlistHash = (id: string) => PLAYLIST_HASH_PREFIX + encodeURIComponent(id);

/** The playlist id from an address hash, or null when it is not a playlist's page. */
export const parsePlaylistHash = (hash: string): string | null => {
	if (!hash.startsWith(PLAYLIST_HASH_PREFIX)) return null;
	try {
		return decodeURIComponent(hash.slice(PLAYLIST_HASH_PREFIX.length));
	} catch {
		return null;
	}
};

// ---------------------------------------------------------------------------------------------
// The playlist file (ADR 0005: later versions of the app must still import it)

export const FILE_FORMAT = 'open-song-lyrics-playlists';
export const FILE_VERSION = 1;

export interface PlaylistFile {
	format: typeof FILE_FORMAT;
	version: number;
	exportedAt: string;
	playlists: Playlist[];
}

export const toFile = (playlists: Playlist[], now: Date): PlaylistFile => ({
	format: FILE_FORMAT,
	version: FILE_VERSION,
	exportedAt: now.toISOString(),
	playlists: sortPlaylists(playlists)
});

/** `open-song-lyrics-playlists-2026-12-15.json`, by the local date. */
export const fileName = (now: Date) => {
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${FILE_FORMAT}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
};

/** A file the user picked that is not a playlist file this app can read. */
export class PlaylistFileError extends Error {
	name = 'PlaylistFileError';
}

const NOT_A_PLAYLIST_FILE = 'This file is not a playlist file exported by Open Song Lyrics.';

const isString = (value: unknown): value is string => typeof value === 'string';

const readSong = (value: unknown): SavedSong => {
	const song = value as Partial<SavedSong> | null;
	if (
		typeof song !== 'object' ||
		song === null ||
		!isString(song.title_si) ||
		normalize(song.title_si) === '' ||
		!(song.title_en === undefined || isString(song.title_en)) ||
		!Array.isArray(song.artists) ||
		!song.artists.every(isString)
	)
		throw new PlaylistFileError(NOT_A_PLAYLIST_FILE);
	return { title_si: song.title_si, title_en: song.title_en ?? '', artists: [...song.artists] };
};

const readPlaylist = (value: unknown): Playlist => {
	const playlist = value as Partial<Playlist> | null;
	if (
		typeof playlist !== 'object' ||
		playlist === null ||
		!isString(playlist.id) ||
		!isString(playlist.name) ||
		normalize(playlist.name) === '' ||
		!Array.isArray(playlist.songs)
	)
		throw new PlaylistFileError(NOT_A_PLAYLIST_FILE);
	return {
		id: playlist.id,
		name: playlist.name,
		songs: playlist.songs.map(readSong),
		createdAt: typeof playlist.createdAt === 'number' ? playlist.createdAt : 0
	};
};

/**
 * The playlists in a playlist file's text.
 * @throws {PlaylistFileError} when the text is not a playlist file, or one from a newer version
 *   of the app.
 */
export const parseFile = (text: string): Playlist[] => {
	let data: Partial<PlaylistFile> | null;
	try {
		data = JSON.parse(text);
	} catch {
		throw new PlaylistFileError(NOT_A_PLAYLIST_FILE);
	}
	if (typeof data !== 'object' || data === null || data.format !== FILE_FORMAT)
		throw new PlaylistFileError(NOT_A_PLAYLIST_FILE);
	if (!Number.isInteger(data.version) || (data.version as number) < 1)
		throw new PlaylistFileError(NOT_A_PLAYLIST_FILE);
	if ((data.version as number) > FILE_VERSION)
		throw new PlaylistFileError(
			'This playlist file was made by a newer version of Open Song Lyrics. Reload the app to update it, then import again.'
		);
	if (!Array.isArray(data.playlists)) throw new PlaylistFileError(NOT_A_PLAYLIST_FILE);
	return data.playlists.map(readPlaylist);
};

/**
 * The device's playlists with a file's playlists merged in; nothing on the device is lost.
 * Favorites gains the file's Favorites. A playlist with the same name as one on the device gains
 * the file's songs it lacks, at the end and in the file's order. Any other playlist is added.
 * Returns only the playlists that changed or are new.
 */
export const mergePlaylists = (
	device: Playlist[],
	incoming: Playlist[],
	newId: () => string,
	now: number
): Playlist[] => {
	const all = device.map((p) => ({ ...p, songs: [...p.songs] }));
	const changed = new Set<Playlist>();
	let added = 0;

	for (const playlist of incoming) {
		let target =
			playlist.id === FAVORITES_ID
				? all.find((p) => p.id === FAVORITES_ID)
				: all.find((p) => sameName(p.name, playlist.name));
		if (!target) {
			// A new playlist sorts after the device's own, in the file's order.
			target =
				playlist.id === FAVORITES_ID
					? newFavorites()
					: { id: newId(), name: cleanName(playlist.name), songs: [], createdAt: now + added++ };
			all.push(target);
			changed.add(target);
		}
		const keys = new Set(target.songs.map(savedKey));
		for (const song of playlist.songs) {
			const key = savedKey(song);
			if (keys.has(key)) continue;
			keys.add(key);
			target.songs.push(song);
			changed.add(target);
		}
	}
	return [...changed];
};
