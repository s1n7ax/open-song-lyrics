#!/usr/bin/env node
/**
 * Fixes the songs file against the lyrics sources (ADR 0007, ADR 0008).
 *
 * Usage: node scripts/song-fix/cli.js <input lyrics.json> <output lyrics.json>
 *          [--report <FIXES.md>] [--source <text naming the input>]
 *
 * Reads the page cache `fetch.js` fills; run that first. Writes the plan to `lists/plan.json`.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPlan } from './apply.js';
import { planFix } from './plan.js';
import { writeReport } from './report.js';

const here = dirname(fileURLToPath(import.meta.url));
const USAGE =
	'Usage: node scripts/song-fix/cli.js <input lyrics.json> <output lyrics.json> [--report <FIXES.md>] [--source <input version>]';
const args = process.argv.slice(2);
/** @param {string} flag */
function option(flag) {
	const at = args.indexOf(flag);
	if (at === -1) return undefined;
	return args.splice(at, 2)[1];
}
const reportPath = option('--report');
const source = option('--source') ?? 'the songs file';
const [input, output] = args;
if (!input || !output || args.length !== 2) {
	console.error(USAGE);
	process.exit(2);
}

const pagesDir = join(here, 'cache', 'pages');
/** @type {import('./sources.js').SourcePage[]} */
const pages = readdirSync(pagesDir)
	.map((file) => JSON.parse(readFileSync(join(pagesDir, file), 'utf8')))
	.filter((page) => !('error' in page));
const text = readFileSync(input, 'utf8');
const songs = JSON.parse(text);
const rejected = JSON.parse(readFileSync(join(here, 'lists', 'rejected.json'), 'utf8'));
const readTitles = JSON.parse(readFileSync(join(here, 'lists', 'titles.json'), 'utf8'));
const { plans } = planFix(songs, pages, rejected, readTitles);
const result = applyPlan(text, plans);
writeFileSync(output, result.text);
writeFileSync(
	join(here, 'lists', 'plan.json'),
	`${JSON.stringify(plans.map((plan) => ({ ...plan, left: undefined })))}\n`
);
if (reportPath) writeFileSync(reportPath, writeReport({ songs, plans, source }));
const count = (/** @type {string} */ status) => plans.filter((p) => p.status === status).length;
console.log(
	`${songs.length} songs from ${pages.length} source pages: ${count('changed')} changed, ${count('removed')} removed, ${count('unresolved')} unresolved, ${count('not-found')} not found, ${count('skipped')} skipped, ${count('ok')} with nothing to fix; ${result.songs.length} songs written to ${output}`
);
