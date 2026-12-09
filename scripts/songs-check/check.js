/**
 * Checks that the songs file (`static/lyrics.json`, ADR 0004) has every field the app reads, with
 * a type the app handles, so a hand-edited song cannot break the app. Fields the app never reads
 * (`track_id`, ratings, albums) are not checked.
 */

/**
 * @typedef {object} Problem
 * @property {string} field the field, as a path: `artists`, `artists[].name_si`
 * @property {string} what what is wrong with it: `missing`, `not a list`
 * @property {number} count how many songs have this problem
 * @property {number} index the index of the first song that has it
 * @property {string} title that song's Sinhala title, or `(no title)`
 */

/**
 * @typedef {object} Result
 * @property {number} songs how many songs the file has; 0 when it is not a list
 * @property {Problem[]} problems empty when the file is good
 */

/**
 * The type of a value, as the failure output names it.
 *
 * @param {unknown} value
 */
const kind = (value) =>
	value === undefined
		? 'missing'
		: value === null
			? 'null'
			: Array.isArray(value)
				? 'a list'
				: typeof value;

/** @param {unknown} value */
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * What is wrong with a field that must be a string, or null when the app falls back to an empty
 * string for it.
 *
 * @param {unknown} value
 * @param {{ nullable?: boolean; nonEmpty?: boolean }} [rules]
 * @returns {string | null}
 */
function stringProblem(value, { nullable = false, nonEmpty = false } = {}) {
	if (typeof value === 'string') return nonEmpty && value.trim() === '' ? 'empty' : null;
	if (value === null && nullable) return null;
	return value === undefined ? 'missing' : `${kind(value)}, not a string`;
}

/**
 * What is wrong with a song, as `[field, what]` pairs, each pair once.
 *
 * @param {unknown} song
 * @returns {[string, string][]}
 */
function songProblems(song) {
	if (!isObject(song)) return [['(song)', `${kind(song)}, not an object`]];
	const record = /** @type {Record<string, unknown>} */ (song);
	/** @type {Map<string, [string, string]>} */
	const found = new Map();
	/** @param {string} field @param {string | null} what */
	const add = (field, what) => {
		if (what) found.set(`${field}\0${what}`, [field, what]);
	};

	// Shown on every card and in the popup, and the artist page sorts by it.
	add('track_name_si', stringProblem(record.track_name_si));
	// Search reads these with `?? ''`, so null is fine; the card shows `artist_name_si` when a
	// song has no artists.
	add('track_name_en', stringProblem(record.track_name_en, { nullable: true }));
	add('artist_name_si', stringProblem(record.artist_name_si, { nullable: true }));
	add('artist_name_en', stringProblem(record.artist_name_en, { nullable: true }));

	const { lyrics, artists } = record;
	if (!Array.isArray(lyrics))
		add('lyrics', lyrics === undefined ? 'missing' : `${kind(lyrics)}, not a list`);
	else if (!lyrics.every((section) => Array.isArray(section)))
		add('lyrics[]', 'a section that is not a list of lines');
	else if (!lyrics.every((section) => section.every((line) => typeof line === 'string')))
		add('lyrics[][]', 'a line that is not a string');

	if (!Array.isArray(artists))
		add('artists', artists === undefined ? 'missing' : `${kind(artists)}, not a list`);
	else {
		// An empty list is fine: the song is credited to no artist.
		for (const artist of artists) {
			if (!isObject(artist)) {
				add('artists[]', `${kind(artist)}, not an object`);
				continue;
			}
			const name = /** @type {Record<string, unknown>} */ (artist);
			add('artists[].name_si', stringProblem(name.name_si, { nonEmpty: true }));
			add('artists[].name_en', stringProblem(name.name_en));
		}
	}
	return [...found.values()];
}

/**
 * Checks a parsed songs file.
 *
 * @param {unknown} songs
 * @returns {Result}
 */
export function checkSongs(songs) {
	/** @param {string} what */
	const unusable = (what) => ({
		songs: 0,
		problems: [{ field: '(top level)', what, count: 0, index: -1, title: '' }]
	});
	if (!Array.isArray(songs)) return unusable(`${kind(songs)}, not a list of songs`);
	if (songs.length === 0) return unusable('no songs');

	/** @type {Map<string, Problem>} */
	const problems = new Map();
	songs.forEach((song, index) => {
		for (const [field, what] of songProblems(song)) {
			const key = `${field}\0${what}`;
			const problem = problems.get(key);
			if (problem) problem.count++;
			else {
				const title = isObject(song) ? song.track_name_si : undefined;
				problems.set(key, {
					field,
					what,
					count: 1,
					index,
					title: typeof title === 'string' && title !== '' ? title : '(no title)'
				});
			}
		}
	});
	return { songs: songs.length, problems: [...problems.values()] };
}

/**
 * The check's output: one line per problem, or the line saying the file is good.
 *
 * @param {Result} result
 * @param {string} source what was checked: a path
 */
export function formatResult({ songs, problems }, source) {
	if (problems.length === 0) return `${source}: ${songs} songs, every field the app reads is good`;
	const lines = problems.map(({ field, what, count, index, title }) =>
		index === -1
			? `- ${field}: ${what}`
			: `- ${field}: ${what} in ${count} of ${songs} songs (${songs - count} of ${songs} have it right), e.g. song #${index} "${title}"`
	);
	return [`${source}: songs are missing what the app needs`, ...lines].join('\n');
}
