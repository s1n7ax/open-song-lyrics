#!/usr/bin/env node
/**
 * Cleans the artist names of the corpus's `lyrics.json`.
 *
 * Usage: node scripts/artist-cleanup/cli.js <corpus lyrics.json> <output lyrics.json>
 *          [--report <LISTS.md>] [--source <text naming the corpus version>]
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanCorpus, ListError, unusedEntries } from './cleanup.js';
import { writeReport } from './report.js';

const here = dirname(fileURLToPath(import.meta.url));

/** @param {string} name */
function readList(name) {
	return JSON.parse(readFileSync(join(here, 'lists', name), 'utf8'));
}

const USAGE =
	'Usage: node scripts/artist-cleanup/cli.js <corpus lyrics.json> <output lyrics.json> [--report <LISTS.md>] [--source <corpus version>]';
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

const lists = { artists: readList('artists.json'), merges: readList('merges.json') };
try {
	const { text, songs, cleaned } = cleanCorpus(readFileSync(input, 'utf8'), lists);
	writeFileSync(output, text);
	if (reportPath) writeFileSync(reportPath, writeReport({ songs, cleaned, lists, source }));
	const changed = songs.filter(
		(song, i) =>
			song.artist_name_si !== cleaned[i].si ||
			song.artist_name_en !== cleaned[i].en ||
			JSON.stringify(song.artists) !== JSON.stringify(cleaned[i].artists)
	).length;
	console.log(`${songs.length} songs, ${changed} with changed artists, written to ${output}`);
	const unused = unusedEntries(lists, cleaned);
	for (const [list, entries] of Object.entries(unused))
		if (entries.length > 0)
			console.log(
				`${entries.length} ${list} entries match no song${entries.length <= 20 ? `: ${entries.join(', ')}` : ''}`
			);
} catch (error) {
	if (!(error instanceof ListError)) throw error;
	console.error(error.message);
	process.exit(1);
}
