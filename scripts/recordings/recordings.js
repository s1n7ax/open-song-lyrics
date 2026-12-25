/**
 * A song that was searched for on YouTube, and the video chosen for it.
 *
 * @typedef {object} Match
 * @property {string} title_si the song's Sinhala title
 * @property {string[]} artists the Sinhala names of its artists
 * @property {string | null} video the YouTube video id, or null when no video was a clear match
 * @property {string} [video_title] the video's title when it was matched
 * @property {string} [channel] the name of the channel it is on
 */

/** @param {string} text */
const normalize = (text) => text.normalize('NFC').replace(/\s+/g, ' ').trim();

/**
 * What the app looks a song up by: the same as `songKey` in `src/lib/playlists/playlists.ts`
 * (ADR 0006), which plain Node cannot import. `recordings.test.js` checks that they agree.
 *
 * @param {Match} match
 */
export const matchKey = ({ title_si, artists }) =>
	[normalize(title_si), ...artists.map(normalize).sort()].join('\n');

/**
 * The app's list: song key to video id, for the songs that have one.
 *
 * @param {Match[]} matches
 * @returns {Record<string, string>}
 */
export const toRecordings = (matches) =>
	Object.fromEntries(
		matches.flatMap((match) => (match.video ? [[matchKey(match), match.video]] : []))
	);
