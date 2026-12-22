import { pickRandomSongs } from '$lib/utils/random-songs';
import type { Song } from './songs.svelte';

/** Songs shown for an empty song search. */
export const RANDOM_SONG_COUNT = 10;

/**
 * The random songs of the empty song search. App-wide, not in the song search component, so the
 * set survives a switch to artist search or playlists and back; a page load starts a new one.
 */
class RandomSongs {
	#corpus: readonly Song[] | null = null;
	#picks: Song[] = [];
	/** Bumped by {@link shuffle}, so readers of {@link of} see the new set. */
	#version = $state(0);

	/** The random set for `songs`, picked the first time and again whenever the corpus is replaced. */
	of(songs: readonly Song[]): Song[] {
		void this.#version;
		if (songs !== this.#corpus) {
			this.#corpus = songs;
			this.#picks = pickRandomSongs(songs, RANDOM_SONG_COUNT);
		}
		return this.#picks;
	}

	/** Replaces the set with songs not in it. */
	shuffle() {
		if (!this.#corpus) return;
		this.#picks = pickRandomSongs(this.#corpus, RANDOM_SONG_COUNT, new Set(this.#picks));
		this.#version++;
	}
}

export const randomSongs = new RandomSongs();
