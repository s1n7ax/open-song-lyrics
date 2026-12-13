import type { Song } from '../../state/songs.svelte';

export interface Artist {
	name_si: string;
	name_en: string;
	songs: Song[];
}

const ARTIST_HASH_PREFIX = '#artist=';
export const ARTISTS_HASH = '#artists';

const bySinhala = new Intl.Collator('si').compare;

/**
 * Whether the songs carry the per-song `artists` list. Songs downloaded before
 * the corpus added it have none, and the artist pages cannot be built from them.
 */
export const hasArtistLists = (songs: Song[]) => songs.some((song) => Array.isArray(song.artists));

/**
 * Groups songs by artist, keyed by the artist's Sinhala name. A duet is listed
 * under each of its artists; songs with no artists are under none. Artists with
 * the most songs come first, and each artist's songs are in Sinhala title order.
 */
export const groupArtists = (songs: Song[]): Artist[] => {
	const artists = new Map<string, Artist>();

	for (const song of songs) {
		for (const { name_si, name_en } of song.artists ?? []) {
			let artist = artists.get(name_si);
			if (!artist) {
				artist = { name_si, name_en, songs: [] };
				artists.set(name_si, artist);
			}
			if (!artist.songs.includes(song)) {
				artist.songs.push(song);
			}
		}
	}

	const list = [...artists.values()];
	for (const artist of list) {
		artist.songs.sort((a, b) => bySinhala(a.track_name_si, b.track_name_si));
	}
	return list.sort((a, b) => b.songs.length - a.songs.length || bySinhala(a.name_si, b.name_si));
};

/** Artists whose Sinhala or English name contains the query, ignoring case. */
export const filterArtists = (artists: Artist[], query: string) => {
	const q = query.trim().toLowerCase();
	if (q === '') {
		return artists;
	}
	return artists.filter(
		(artist) => artist.name_si.toLowerCase().includes(q) || artist.name_en.toLowerCase().includes(q)
	);
};

/** The address hash of an artist's page. */
export const artistHash = (nameSi: string) => ARTIST_HASH_PREFIX + encodeURIComponent(nameSi);

/** The artist's Sinhala name from an address hash, or null when it is not an artist page. */
export const parseArtistHash = (hash: string): string | null => {
	if (!hash.startsWith(ARTIST_HASH_PREFIX)) {
		return null;
	}
	try {
		return decodeURIComponent(hash.slice(ARTIST_HASH_PREFIX.length));
	} catch {
		return null;
	}
};

/** "1 song", "12 songs". */
export const songCount = (artist: Artist) =>
	`${artist.songs.length} ${artist.songs.length === 1 ? 'song' : 'songs'}`;
