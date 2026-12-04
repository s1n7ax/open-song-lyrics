/**
 * Builds the link that opens GitHub's pre-filled "new issue" page for a lyrics request in the
 * corpus repo. See docs/adr/0003-lyrics-requests-open-a-prefilled-github-issue.md.
 */

/** The only repo lyrics requests go to. The user cannot change it. */
export const CORPUS_REPO = 's1n7ax/sinhala-songs-corpus';

/** The issue form in the corpus repo; its `labels:` key adds `lyrics-request` for every sender. */
export const REQUEST_TEMPLATE = 'lyrics-request.yml';

/** Longest song name or artist the form accepts. */
export const MAX_FIELD_LENGTH = 100;

/** Longest link sent to GitHub; GitHub fails a little above this (500 at 7,000, 414 at 9,000). */
export const MAX_URL_LENGTH = 6000;

export interface LyricsRequest {
	song: string;
	artist: string;
	lyrics: string;
}

export interface RequestLink {
	url: string;
	/** True when the lyrics were too long for the link and were left out of it. */
	lyricsLeftOut: boolean;
}

export const requestTitle = (song: string, artist: string): string =>
	artist ? `Lyrics request: ${song} — ${artist}` : `Lyrics request: ${song}`;

const buildUrl = (song: string, artist: string, lyrics: string): string => {
	const params = new URLSearchParams({
		template: REQUEST_TEMPLATE,
		title: requestTitle(song, artist),
		song,
		artist,
		lyrics
	});
	return `https://github.com/${CORPUS_REPO}/issues/new?${params}`;
};

/**
 * Returns the new-issue link for a request. Lyrics that would push the link past
 * {@link MAX_URL_LENGTH} are left out, and `lyricsLeftOut` says so.
 */
export const requestLink = (request: LyricsRequest): RequestLink => {
	const song = request.song.trim();
	const artist = request.artist.trim();
	const lyrics = request.lyrics.trim();

	const url = buildUrl(song, artist, lyrics);
	if (url.length <= MAX_URL_LENGTH) {
		return { url, lyricsLeftOut: false };
	}
	return { url: buildUrl(song, artist, ''), lyricsLeftOut: true };
};
