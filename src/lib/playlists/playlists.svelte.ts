import { db, PLAYLIST_TABLE } from '$lib/db/db';
import type { Song } from '../../state/songs.svelte';

/** PROTOTYPE: a saved song keeps enough to show it once the corpus no longer has it. */
export interface SavedSong {
	key: string;
	title_si: string;
	title_en: string;
	credit: string;
}

export interface Playlist {
	id: string;
	name: string;
	songs: SavedSong[];
	createdAt: number;
}

export const FAVORITES_ID = 'favorites';

/** PROTOTYPE key: the corpus has no unique song id yet (track_id repeats). */
export const songKey = (song: Song) =>
	song.track_name_si.trim() + '|' + (song.artists?.map((a) => a.name_si).join(',') ?? song.artist_name_si);

const toSaved = (song: Song): SavedSong => ({
	key: songKey(song),
	title_si: song.track_name_si,
	title_en: song.track_name_en,
	credit: song.artists?.map((a) => a.name_si).join(', ') ?? song.artist_name_si
});

class PlaylistState {
	playlists = $state<Playlist[]>([]);
	loaded = $state(false);

	get favorites() {
		return this.playlists.find((p) => p.id === FAVORITES_ID)!;
	}

	async load() {
		const idb = await db();
		const all: Playlist[] = await idb.getAll(PLAYLIST_TABLE);
		if (!all.some((p) => p.id === FAVORITES_ID)) {
			const fav = { id: FAVORITES_ID, name: 'Favorites', songs: [], createdAt: 0 };
			await idb.put(PLAYLIST_TABLE, fav);
			all.push(fav);
		}
		all.sort((a, b) => a.createdAt - b.createdAt);
		this.playlists = all;
		this.loaded = true;
	}

	private async save(p: Playlist) {
		const idb = await db();
		await idb.put(PLAYLIST_TABLE, $state.snapshot(p));
	}

	has(playlistId: string, song: Song) {
		const key = songKey(song);
		return !!this.playlists.find((p) => p.id === playlistId)?.songs.some((s) => s.key === key);
	}

	async toggle(playlistId: string, song: Song) {
		const p = this.playlists.find((x) => x.id === playlistId);
		if (!p) return;
		const key = songKey(song);
		const i = p.songs.findIndex((s) => s.key === key);
		if (i >= 0) p.songs.splice(i, 1);
		else p.songs.push(toSaved(song));
		await this.save(p);
	}

	async removeAt(playlistId: string, index: number) {
		const p = this.playlists.find((x) => x.id === playlistId);
		if (!p) return;
		p.songs.splice(index, 1);
		await this.save(p);
	}

	async move(playlistId: string, from: number, to: number) {
		const p = this.playlists.find((x) => x.id === playlistId);
		if (!p || to < 0 || to >= p.songs.length) return;
		const [s] = p.songs.splice(from, 1);
		p.songs.splice(to, 0, s);
		await this.save(p);
	}

	async create(name: string) {
		const p: Playlist = { id: crypto.randomUUID(), name: name.trim(), songs: [], createdAt: Date.now() };
		this.playlists.push(p);
		await this.save(p);
		return p.id;
	}

	async rename(id: string, name: string) {
		const p = this.playlists.find((x) => x.id === id);
		if (!p || id === FAVORITES_ID) return;
		p.name = name.trim();
		await this.save(p);
	}

	async remove(id: string) {
		if (id === FAVORITES_ID) return;
		this.playlists = this.playlists.filter((p) => p.id !== id);
		const idb = await db();
		await idb.delete(PLAYLIST_TABLE, id);
	}

	exportFile() {
		const data = { format: 'open-song-lyrics-playlists', version: 1, playlists: $state.snapshot(this.playlists) };
		const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
		const a = document.createElement('a');
		a.href = url;
		a.download = 'playlists.json';
		a.click();
		URL.revokeObjectURL(url);
	}

	/** Merges: playlists of the same name gain the file's songs; nothing on the device is lost. */
	async importFile(file: File) {
		const data = JSON.parse(await file.text());
		if (data?.format !== 'open-song-lyrics-playlists' || !Array.isArray(data.playlists))
			throw new Error('This file is not a playlist file.');
		for (const incoming of data.playlists as Playlist[]) {
			let target =
				incoming.id === FAVORITES_ID
					? this.favorites
					: this.playlists.find((p) => p.id !== FAVORITES_ID && p.name === incoming.name);
			if (!target) {
				await this.create(incoming.name);
				target = this.playlists.at(-1)!;
			}
			for (const s of incoming.songs) if (!target.songs.some((x) => x.key === s.key)) target.songs.push(s);
			await this.save(target);
		}
	}
}

export const playlistState = new PlaylistState();

/** The corpus songs by key, for opening saved songs and spotting unavailable ones. */
export const songsByKey = (songs: Song[]) => new Map(songs.map((s) => [songKey(s), s]));
