/**
 * Writes a plan (`plan.js`) into the songs file. Removed songs' blocks go, changed songs' blocks
 * are rewritten, and every other line of the file stays as it is, so a diff shows only the fix.
 */

/** @typedef {import('../song-dedup/dedup.js').Song} Song */
/** @typedef {import('./plan.js').SongPlan} SongPlan */
/** @typedef {import('./plan.js').Change} Change */

const LETTER = '[\\u0D80-\\u0DFF\\u200C\\u200D]';

/**
 * Replaces a whole word (or two words) in a line, everywhere it stands on its own.
 *
 * @param {string} line
 * @param {string} from
 * @param {string} to
 */
export function replaceWord(line, from, to) {
	const escaped = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	return line.replace(new RegExp(`(?<!${LETTER})${escaped}(?!${LETTER})`, 'gu'), to);
}

/**
 * The song as the plan leaves it.
 *
 * @param {Song[]} songs the file's songs before the fix
 * @param {SongPlan} plan
 * @returns {Song}
 */
export function fixedSong(songs, plan) {
	const song = songs[plan.index];
	const base = songs[plan.lyricsFrom ?? plan.index].lyrics;
	/** @type {Map<number, Change[]>} */
	const byLine = new Map();
	/** @type {Map<number, string[]>} */
	const added = new Map();
	for (const change of plan.changes) {
		if (change.what === 'word' && change.line)
			byLine.set(change.line, [...(byLine.get(change.line) ?? []), change]);
		if (change.what === 'line' && change.line)
			added.set(change.line, [...(added.get(change.line) ?? []), change.to]);
	}
	let n = 0;
	const lyrics = base.map((section) =>
		section.flatMap((line) => {
			n++;
			let text = line;
			for (const change of byLine.get(n) ?? []) text = replaceWord(text, change.from, change.to);
			return [text, ...(added.get(n) ?? [])];
		})
	);
	const title = plan.changes.find((c) => c.what === 'title_si');
	const english = plan.changes.find((c) => c.what === 'title_en');
	return {
		...song,
		track_name_si: title ? title.to : song.track_name_si,
		track_name_en: english ? english.to : song.track_name_en,
		lyrics
	};
}

const SONG_START = /^\s*\{\s*$/u;
const SONG_END = /^\s*\},?\s*$/u;
const STRING = /"(?:[^"\\]|\\.)*"/gu;

/**
 * Rewrites one song's block for its fixed song.
 *
 * @param {string[]} block the song's lines, braces included
 * @param {Song} before
 * @param {Song} after
 */
function rewriteBlock(block, before, after) {
	const lines = [...block];
	for (const field of /** @type {const} */ (['track_name_si', 'track_name_en'])) {
		if (before[field] === after[field]) continue;
		const at = lines.findIndex((line) => line.trimStart().startsWith(`"${field}":`));
		lines[at] = lines[at].replace(
			/^(\s*"[^"]+": ).*?(,?)$/u,
			(_, start, comma) => `${start}${JSON.stringify(after[field])}${comma}`
		);
	}
	const start = lines.findIndex((line) => line.trimStart().startsWith('"lyrics":'));
	const indent = /^\s*/u.exec(lines[start])?.[0] ?? '';
	if (start === -1) throw new Error(`track ${before.track_id}: no lyrics to rewrite`);
	// The lyrics run to the line where their brackets close, strings aside.
	let end = start;
	for (let depth = 0; ; end++) {
		for (const char of lines[end].replace(STRING, '""').replace(/^\s*""\s*:/u, ''))
			if (char === '[') depth++;
			else if (char === ']') depth--;
		if (depth === 0) break;
	}
	const region = lines.slice(start, end + 1);
	const sameShape =
		before.lyrics.length === after.lyrics.length &&
		before.lyrics.every((section, k) => section.length === after.lyrics[k].length);
	/** @type {string[]} */
	let rewritten;
	if (sameShape) {
		const flat = after.lyrics.flat();
		let k = 0;
		rewritten = region.map((line, r) =>
			line.replace(STRING, (token) =>
				r === 0 && token === '"lyrics"' ? token : JSON.stringify(flat[k++])
			)
		);
		if (k !== flat.length)
			throw new Error(`track ${before.track_id}: the lyrics lines did not line up`);
	} else {
		const comma = region[region.length - 1].trimEnd().endsWith(',') ? ',' : '';
		rewritten = [
			`${indent}"lyrics": [`,
			...after.lyrics.map((section, k) => {
				const end = k < after.lyrics.length - 1 ? ',' : '';
				return [
					`${indent}  [`,
					...section.map(
						(line, j) => `${indent}    ${JSON.stringify(line)}${j < section.length - 1 ? ',' : ''}`
					),
					`${indent}  ]${end}`
				].join('\n');
			}),
			`${indent}]${comma}`
		];
	}
	lines.splice(start, end - start + 1, ...rewritten.join('\n').split('\n'));
	return lines;
}

/**
 * Applies the plan to the file's text.
 *
 * @param {string} text the songs file before the fix
 * @param {SongPlan[]} plans one per song, in file order
 * @returns {{ text: string, songs: Song[] }}
 */
export function applyPlan(text, plans) {
	/** @type {Song[]} */
	const songs = JSON.parse(text);
	if (plans.length !== songs.length)
		throw new Error(`the plan has ${plans.length} songs, the file ${songs.length}`);
	const removed = new Set(plans.filter((p) => p.status === 'removed').map((p) => p.index));
	/** @type {Map<number, Song>} */
	const fixed = new Map(
		plans.filter((p) => p.status === 'changed').map((p) => [p.index, fixedSong(songs, p)])
	);
	const out = /** @type {string[]} */ ([]);
	let index = -1;
	let depth = 0;
	/** @type {string[]} */
	let block = [];
	for (const line of text.split('\n')) {
		if (depth === 0) {
			if (SONG_START.test(line) && out.length > 0) {
				depth = 1;
				index++;
				block = [line];
				continue;
			}
			out.push(line);
			continue;
		}
		block.push(line);
		if (SONG_END.test(line) && /^\s*/u.exec(line)?.[0] === /^\s*/u.exec(block[0])?.[0]) {
			depth = 0;
			if (removed.has(index)) {
				// The last song of the file has no comma after it, so the song before it loses its.
				if (!line.trimEnd().endsWith(',')) {
					const last = out.length - 1;
					out[last] = out[last].replace(/,(\s*)$/u, '$1');
				}
				continue;
			}
			const after = fixed.get(index);
			out.push(...(after ? rewriteBlock(block, songs[index], after) : block));
		}
	}
	if (index !== songs.length - 1)
		throw new Error(`found ${index + 1} song blocks for ${songs.length} songs`);
	const result = out.join('\n');
	checkResult(songs, JSON.parse(result), plans, fixed);
	return { text: result, songs: JSON.parse(result) };
}

/** @param {string} line */
const repeatMarks = (line) => (line.match(/\/+/g) ?? []).join('');

/**
 * Proves the fixed file holds every song but the removed ones: songs the plan does not change are
 * as they were, and changed songs keep their sections, line breaks and repeat marks.
 *
 * @param {Song[]} before
 * @param {Song[]} after
 * @param {SongPlan[]} plans
 * @param {Map<number, Song>} fixed
 */
function checkResult(before, after, plans, fixed) {
	const kept = plans.filter((p) => p.status !== 'removed');
	if (after.length !== kept.length)
		throw new Error(`the file has ${after.length} songs instead of ${kept.length}`);
	kept.forEach((plan, k) => {
		const expected = fixed.get(plan.index) ?? before[plan.index];
		if (JSON.stringify(after[k]) !== JSON.stringify(expected))
			throw new Error(`song ${plan.index + 1}: not as the plan says`);
		if (!fixed.has(plan.index)) return;
		const base = before[plan.lyricsFrom ?? plan.index].lyrics;
		const addedLines = plan.changes.filter((c) => c.what === 'line').length;
		if (expected.lyrics.length !== base.length)
			throw new Error(`song ${plan.index + 1}: its sections changed`);
		if (expected.lyrics.flat().length !== base.flat().length + addedLines)
			throw new Error(`song ${plan.index + 1}: its lines changed`);
		const marks = (/** @type {string[][]} */ lyrics) => lyrics.flat().map(repeatMarks).join('|');
		const withoutAdded = expected.lyrics.map((section) =>
			section.filter((line) => !plan.changes.some((c) => c.what === 'line' && c.to === line))
		);
		if (marks(withoutAdded) !== marks(base))
			throw new Error(`song ${plan.index + 1}: its repeat marks changed`);
	});
}
