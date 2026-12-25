import { songKey } from '$lib/playlists/playlists';
import { cardArtists } from '$lib/utils/song-card';
import type { Song } from '../../state/songs.svelte';

/** Recordings by song: `songKey` (ADR 0006) to YouTube video id. */
export type Recordings = Readonly<Record<string, string>>;

/** Kept out of the app's main script, so opening the app does not wait for it. */
export const loadRecordings = async (): Promise<Recordings> =>
	(await import('$lib/data/recordings.json')).default;

/** The song's YouTube video id, or undefined when it has no recording. */
export const recordingOf = (recordings: Recordings, song: Song): string | undefined =>
	recordings[songKey(song)];

/** A YouTube search for the song, for songs without a playable recording. */
export const youTubeSearchUrl = (song: Song) => {
	const words = [song.track_name_si, ...cardArtists(song).map((artist) => artist.name_si)];
	return `https://www.youtube.com/results?${new URLSearchParams({ search_query: words.join(' ') })}`;
};

/** `3:07`, or `1:02:03` from an hour on. */
export const formatTime = (seconds: number) => {
	const total = Math.max(0, Math.floor(seconds));
	const pad = (n: number) => String(n).padStart(2, '0');
	const [h, m, s] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
	return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};
