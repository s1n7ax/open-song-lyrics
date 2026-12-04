#!/usr/bin/env node
/**
 * Removes duplicate songs from the artist-cleaned `lyrics.json`.
 *
 * Usage: node scripts/song-dedup/cli.js <input lyrics.json> <output lyrics.json>
 *          [--report <DUPLICATES.md>] [--source <text naming the input>]
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dedupCorpus, PickError } from './dedup.js';
import { writeReport } from './report.js';

const here = dirname(fileURLToPath(import.meta.url));

const USAGE =
	'Usage: node scripts/song-dedup/cli.js <input lyrics.json> <output lyrics.json> [--report <DUPLICATES.md>] [--source <input version>]';
const args = process.argv.slice(2);
let badArgs = false;
/** @param {string} flag */
function option(flag) {
	const at = args.indexOf(flag);
	if (at === -1) return undefined;
	const [, value] = args.splice(at, 2);
	if (value === undefined || value.startsWith('--')) badArgs = true;
	return value;
}
const reportPath = option('--report');
const source = option('--source') ?? 'the corpus';
const [input, output] = args;
if (badArgs || !input || !output || args.length !== 2) {
	console.error(USAGE);
	process.exit(2);
}

/** @type {import('./dedup.js').Pick[]} */
const picks = JSON.parse(readFileSync(join(here, 'lists', 'picks.json'), 'utf8'));
try {
	const { text, songs, sets, different, unusedPicks } = dedupCorpus(
		readFileSync(input, 'utf8'),
		picks
	);
	writeFileSync(output, text);
	if (reportPath)
		writeFileSync(reportPath, writeReport({ sets, different, songs: songs.length, source }));
	const removed = sets.reduce((sum, set) => sum + set.removed.length, 0);
	console.log(
		`${songs.length} songs, ${removed} duplicates removed from ${sets.length} sets, ${different.length} matches kept as different songs, written to ${output}`
	);
	if (unusedPicks.length > 0)
		console.log(
			`${unusedPicks.length} picks match no set${unusedPicks.length <= 20 ? `: ${unusedPicks.map((pick) => pick.title).join(', ')}` : ''}`
		);
} catch (error) {
	if (!(error instanceof PickError)) throw error;
	console.error(error.message);
	process.exit(1);
}
