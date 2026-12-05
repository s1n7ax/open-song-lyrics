#!/usr/bin/env node
/**
 * Checks that a corpus `lyrics.json` has every field the app reads (ADR 0004). Exits 1 when it does
 * not, or when it cannot be downloaded or parsed.
 *
 * Usage: node scripts/corpus-check/cli.js [<lyrics.json path or URL>]
 *
 * With no argument it checks the live corpus, the file the app downloads.
 */

import { readFile } from 'node:fs/promises';
import { CORPUS_URL } from '../../src/lib/corpus-url.js';
import { checkCorpus, formatResult } from './check.js';

const USAGE = 'Usage: node scripts/corpus-check/cli.js [<lyrics.json path or URL>]';
const args = process.argv.slice(2);
if (args.length > 1 || args[0]?.startsWith('-')) {
	console.error(USAGE);
	process.exit(2);
}
const source = args[0] ?? CORPUS_URL;

/** @param {string} from */
async function load(from) {
	if (!/^https?:\/\//u.test(from)) return readFile(from, 'utf8');
	const response = await fetch(from);
	if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
	return response.text();
}

let text;
try {
	text = await load(source);
} catch (error) {
	console.error(
		`${source}: could not read the corpus: ${error instanceof Error ? error.message : error}`
	);
	process.exit(1);
}

let corpus;
try {
	corpus = JSON.parse(text);
} catch (error) {
	console.error(
		`${source}: the corpus is not valid JSON: ${error instanceof Error ? error.message : error}`
	);
	process.exit(1);
}

const result = checkCorpus(corpus);
const output = formatResult(result, source);
if (result.problems.length > 0) {
	console.error(output);
	process.exit(1);
}
console.log(output);
