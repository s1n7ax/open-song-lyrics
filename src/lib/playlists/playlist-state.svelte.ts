import { db, PLAYLIST_TABLE } from '$lib/db/db';
import type { Song } from '../../state/songs.svelte';
import {
	addSong,
	cleanName,
	FAVORITES_ID,
	fileName,
	hasSong,
	mergePlaylists,
	moveSong,
	newFavorites,
	parseFile,
	removeSongAt,
	sortPlaylists,
	toFile,
	toggleSong,
	type Playlist
} from './playlists';

/**
 * The user's playlists, kept in the browser's database and never sent anywhere (ADR 0005).
 * Every change replaces the changed playlist in `playlists` and writes it to the database.
 */
class PlaylistState {
	/** Favorites first, then the user's playlists, oldest first. Replace it to update it. */
	playlists = $state.raw<Playlist[]>([]);

	get(id: string) {
		return this.playlists.find((p) => p.id === id);
	}

	has(id: string, song: Song) {
		const playlist = this.get(id);
		return playlist ? hasSong(playlist, song) : false;
	}

	/** Reads the playlists from the database, creating Favorites the first time. */
	async load() {
		const idb = await db();
		const all: Playlist[] = await idb.getAll(PLAYLIST_TABLE);
		if (!all.some((p) => p.id === FAVORITES_ID)) {
			const favorites = newFavorites();
			await idb.put(PLAYLIST_TABLE, favorites);
			all.push(favorites);
		}
		this.playlists = sortPlaylists(all);
	}

	/**
	 * Shows the change at once, so quick taps build on each other, and writes it in one
	 * transaction. If the write fails, the playlists are read back from the database.
	 */
	private async save(...changed: Playlist[]) {
		const ids = new Set(changed.map((p) => p.id));
		this.playlists = sortPlaylists([...this.playlists.filter((p) => !ids.has(p.id)), ...changed]);
		try {
			const tx = (await db()).transaction(PLAYLIST_TABLE, 'readwrite');
			await Promise.all([...changed.map((p) => tx.store.put(p)), tx.done]);
		} catch (error) {
			await this.load();
			throw error;
		}
	}

	private async update(id: string, change: (playlist: Playlist) => Playlist) {
		const playlist = this.get(id);
		if (!playlist) return;
		const updated = change(playlist);
		if (updated !== playlist) await this.save(updated);
	}

	toggle(id: string, song: Song) {
		return this.update(id, (p) => toggleSong(p, song));
	}

	add(id: string, song: Song) {
		return this.update(id, (p) => addSong(p, song));
	}

	removeAt(id: string, index: number) {
		return this.update(id, (p) => removeSongAt(p, index));
	}

	move(id: string, from: number, to: number) {
		return this.update(id, (p) => moveSong(p, from, to));
	}

	/** Creates an empty playlist and returns its id. Check the name with `nameProblem` first. */
	async create(name: string) {
		const playlist: Playlist = {
			id: crypto.randomUUID(),
			name: cleanName(name),
			songs: [],
			createdAt: Date.now()
		};
		await this.save(playlist);
		return playlist.id;
	}

	/** Favorites keeps its name. Check the name with `nameProblem` first. */
	rename(id: string, name: string) {
		if (id === FAVORITES_ID) return Promise.resolve();
		return this.update(id, (p) => ({ ...p, name: cleanName(name) }));
	}

	/** Favorites cannot be deleted. */
	async delete(id: string) {
		if (id === FAVORITES_ID) return;
		this.playlists = this.playlists.filter((p) => p.id !== id);
		await (await db()).delete(PLAYLIST_TABLE, id);
	}

	/** Saves every playlist to a playlist file in the browser's downloads. */
	export() {
		const now = new Date();
		const blob = new Blob([JSON.stringify(toFile(this.playlists, now), null, '\t')], {
			type: 'application/json'
		});
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = fileName(now);
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 0);
	}

	/**
	 * Merges a playlist file into the device's playlists, all at once or not at all.
	 * @throws {PlaylistFileError} when the file is not a playlist file; nothing is changed.
	 */
	async import(file: File) {
		const incoming = parseFile(await file.text());
		const changed = mergePlaylists(this.playlists, incoming, () => crypto.randomUUID(), Date.now());
		if (changed.length) await this.save(...changed);
	}
}

export const playlistState = new PlaylistState();
