#!/usr/bin/env node
/**
 * Fills the local page cache with every song page of the lyrics sources (`sources.js`). The cache
 * (`scripts/song-fix/cache/`) is never committed (ADR 0008): it holds each page read into its
 * title, artists and lyric lines, one JSON file per page, so the fetch resumes where it stopped.
 *
 * The fetch is polite: it obeys each site's robots.txt, names itself plainly, and makes at most
 * two requests per second per site.
 *
 * Usage: node scripts/song-fix/fetch.js [--max-seconds <n>] [--site lw|ssb]
 */

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITES } from './sources.js';

const here = dirname(fileURLToPath(import.meta.url));
export const CACHE = join(here, 'cache');
const AGENT = 'open-song-lyrics-fix/1.0 (lyrics typo check)';
const GAP_MS = 500;

const args = process.argv.slice(2);
const maxSeconds = Number(args[args.indexOf('--max-seconds') + 1]) || Infinity;
const onlySite = args.includes('--site') ? args[args.indexOf('--site') + 1] : undefined;
const deadline = Date.now() + maxSeconds * 1000;

/** @param {number} ms */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** @param {string} url */
export const pageFile = (url) =>
	join(CACHE, 'pages', `${createHash('sha1').update(url).digest('hex')}.json`);

/**
 * The `Disallow` prefixes robots.txt sets for every user agent.
 *
 * @param {string} text
 */
function disallowed(text) {
	const rules = [];
	let applies = false;
	for (const line of text.split(/\r?\n/)) {
		const [key, ...rest] = line.split(':');
		const value = rest.join(':').trim();
		if (/^user-agent$/i.test(key.trim())) applies = value === '*';
		else if (applies && /^disallow$/i.test(key.trim()) && value) rules.push(value);
	}
	return rules;
}

/** @param {keyof typeof SITES} key */
async function crawl(key) {
	const site = SITES[key];
	let last = 0;
	/** @param {string} url @returns {Promise<{ status: number; text: string }>} */
	const request = async (url) => {
		for (let attempt = 0; ; attempt++) {
			const start = Math.max(Date.now(), last + GAP_MS);
			last = start;
			if (start > Date.now()) await sleep(start - Date.now());
			try {
				const response = await fetch(url, {
					headers: { 'user-agent': AGENT },
					signal: AbortSignal.timeout(30000)
				});
				const text = await response.text();
				if ((response.status === 429 || response.status >= 500) && attempt < 3) {
					await sleep(5000 * (attempt + 1));
					continue;
				}
				return { status: response.status, text };
			} catch (error) {
				if (attempt >= 3) return { status: 0, text: String(error) };
				await sleep(5000 * (attempt + 1));
			}
		}
	};
	/** @param {string} url */
	const get = async (url) => {
		const { status, text } = await request(url);
		if (status !== 200) throw new Error(`${url} answered ${status}`);
		return text;
	};

	const rules = disallowed(await get(`${site.host}/robots.txt`));
	const indexFile = join(CACHE, `${key}-pages.json`);
	/** @type {string[]} */
	const urls = existsSync(indexFile)
		? JSON.parse(readFileSync(indexFile, 'utf8'))
		: await site.sitemaps(get);
	writeFileSync(indexFile, JSON.stringify(urls, null, 1));
	const allowed = urls.filter((url) => {
		const path = new URL(url).pathname + new URL(url).search;
		return !rules.some((rule) =>
			new RegExp('^' + rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')).test(path)
		);
	});
	let fetched = 0;
	let failed = 0;
	const todo = allowed.filter((url) => !existsSync(pageFile(url)));
	// A few requests may be in flight at once, but a new one starts at most every GAP_MS.
	const worker = async () => {
		for (let url = todo.shift(); url && Date.now() < deadline; url = todo.shift()) {
			const { status, text } = await request(url);
			const page = status === 200 ? site.parse(url, text) : null;
			// A network error or a busy server is tried again on the next run; a missing page is not.
			if (!page && status !== 200 && status !== 404 && status !== 410) {
				failed++;
				continue;
			}
			writeFileSync(pageFile(url), JSON.stringify(page ?? { url, site: key, error: status }));
			if (page) fetched++;
			else failed++;
		}
	};
	await Promise.all([worker(), worker(), worker()]);
	const left = allowed.filter((url) => !existsSync(pageFile(url))).length;
	console.log(
		`${key}: ${allowed.length} pages, ${fetched} read now, ${failed} failed now, ${left} left`
	);
	return left;
}

mkdirSync(join(CACHE, 'pages'), { recursive: true });
const keys = /** @type {(keyof typeof SITES)[]} */ (onlySite ? [onlySite] : Object.keys(SITES));
const left = await Promise.all(keys.map(crawl));
process.exit(left.some((n) => n > 0) ? 3 : 0);
