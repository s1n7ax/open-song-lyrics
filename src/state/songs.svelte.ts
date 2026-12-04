/** One artist credited on a song, from the corpus's per-song `artists` list (ADR 0002). */
export interface SongArtist {
	name_si: string;
	name_en: string;
}

export interface Song {
	track_id: string;
	track_name_en: string;
	track_name_si: string;
	track_rating: number;
	album_name_en: string;
	album_name_si: string;
	artist_name_en: string;
	artist_name_si: string;
	artist_rating: string;
	/** Missing in songs downloaded before the corpus had artist lists. */
	artists?: SongArtist[];
	lyrics: string[][];
}

class SongState {
	isLoadingSongs = $state(true);
	/**
	 * Raw, not deeply reactive: the corpus is never mutated in place, and deep
	 * proxies over ~5,000 songs made copying it for the search worker take seconds.
	 * Replace the whole array to update it.
	 */
	songs = $state.raw<Song[] | null>(null);
}

export const songState = new SongState();
