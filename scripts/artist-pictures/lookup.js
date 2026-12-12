/**
 * The rules of the artist picture lookup, kept apart from the network calls so they can be tested.
 * `cli.js` asks Wikipedia, Wikidata and Wikimedia Commons; these functions decide what counts.
 */

/**
 * @typedef {object} SongArtist
 * @property {string} name_si
 * @property {string} name_en
 */

/**
 * @typedef {object} Candidate a Wikipedia article whose free lead image may show the artist
 * @property {'en' | 'si'} wiki the Wikipedia it is on
 * @property {string} title the article's title
 * @property {string | undefined} image the Commons file name of its free lead image
 * @property {string | undefined} description its short description in English
 * @property {boolean} disambiguation whether the article is a disambiguation page
 */

/**
 * @typedef {object} Picture one entry of the picture list, `src/lib/data/artist-pictures.json`
 * @property {string} name_si the artist's Sinhala name, as on the songs
 * @property {string} name_en the artist's English name, as on the songs
 * @property {string} page the Wikipedia article the picture was found on, for review
 * @property {string} small a ~120 px wide thumbnail, for the list and the lyrics view
 * @property {string} large a ~330 px wide thumbnail, for the artist page
 * @property {string} author the picture's author, as plain text
 * @property {string} licence the picture's licence, e.g. `CC BY-SA 4.0`
 * @property {string} source the picture's Commons file page
 */

/**
 * Words in a short description that make an article about a musician. Matched as whole words,
 * so `banda` or `composers'` do not slip through by accident.
 */
const MUSICIAN =
	/\b(singers?|songstress(?:es)?|musicians?|vocalists?|bands?|composers?|duo|rappers?|songwriters?|lyricists?|recording artists?|music (?:group|director|producer)s?|playback|baila)\b/i;

/**
 * Whether a short description describes a Sri Lankan musician or act. Matching an artist by name
 * alone found the wrong subject for about 30% of names (`Galaxy`, `Nero`, `DNA`, a politician, a
 * cricketer), so only these articles count.
 *
 * @param {string | undefined} description
 */
export const isSriLankanMusician = (description) =>
	description !== undefined && /\bSri Lankan?\b/i.test(description) && MUSICIAN.test(description);

/**
 * Whether a Commons file is a photo. Some articles lead with the artist's signature, drawn as SVG
 * (`Signature_of_H._R._Jothipala.svg`), which is no picture of the artist.
 *
 * @param {string | undefined} file
 */
export const isPhoto = (file) =>
	file !== undefined &&
	/\.(jpe?g|png|webp|tiff?)$/i.test(file) &&
	!/signature|autograph|logo/i.test(file);

/**
 * Whether an article found by the artist's name may give the artist's picture: its free lead image
 * is a photo, it is not a disambiguation page, and it describes a Sri Lankan musician.
 *
 * @param {Candidate} candidate
 */
export const isMatch = (candidate) =>
	isPhoto(candidate.image) &&
	!candidate.disambiguation &&
	isSriLankanMusician(candidate.description);

/**
 * The artists on the songs, each once, keyed by their Sinhala name as the app keys them.
 *
 * @param {{ artists?: SongArtist[] }[]} songs
 * @returns {SongArtist[]}
 */
export function songArtists(songs) {
	/** @type {Map<string, SongArtist>} */
	const artists = new Map();
	for (const song of songs) {
		for (const { name_si, name_en } of song.artists ?? []) {
			if (!artists.has(name_si)) artists.set(name_si, { name_si, name_en });
		}
	}
	return [...artists.values()];
}

/** @type {Record<string, string>} */
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/**
 * Commons metadata is HTML; the app shows it as text.
 *
 * @param {string | undefined} html
 */
export function plainText(html) {
	return (html ?? '')
		.replace(/<br\s*\/?>/gi, ', ')
		.replace(/<[^>]*>/g, '')
		.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
			if (code[0] === '#') {
				const n =
					code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
				return String.fromCodePoint(n);
			}
			return ENTITIES[code.toLowerCase()] ?? whole;
		})
		.replace(/\s+/g, ' ')
		.trim();
}

/**
 * A Wikimedia URL without the tracking query the API adds (`?utm_source=…`).
 *
 * @param {string} url
 */
export const withoutQuery = (url) => url.split('?')[0];

/**
 * The address of a Wikipedia article.
 *
 * @param {'en' | 'si'} wiki
 * @param {string} title
 */
export const articleUrl = (wiki, title) =>
	`https://${wiki}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

/**
 * @typedef {object} FileInfo what Commons says about one file
 * @property {string} small thumbnail URL at the small width
 * @property {string} large thumbnail URL at the large width
 * @property {string} source the file's description page
 * @property {string | undefined} artist the `Artist` metadata, HTML
 * @property {string | undefined} licence the `LicenseShortName` metadata
 */

/**
 * The list entry for an artist and the picture found for them, or null when Commons gives no
 * licence for the file (then it cannot be attributed, so it is not shown).
 *
 * @param {SongArtist} artist
 * @param {Candidate} candidate
 * @param {FileInfo} file
 * @returns {Picture | null}
 */
export function toPicture(artist, candidate, file) {
	const licence = plainText(file.licence);
	if (licence === '') return null;
	return {
		name_si: artist.name_si,
		name_en: artist.name_en,
		page: articleUrl(candidate.wiki, candidate.title),
		small: withoutQuery(file.small),
		large: withoutQuery(file.large),
		author: plainText(file.artist) || 'Unknown author',
		licence,
		source: file.source
	};
}

/**
 * Splits a list into chunks of at most `size`, as the APIs take at most 50 titles a request.
 *
 * @template T
 * @param {T[]} list
 * @param {number} size
 * @returns {T[][]}
 */
export function chunks(list, size) {
	/** @type {T[][]} */
	const out = [];
	for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
	return out;
}
