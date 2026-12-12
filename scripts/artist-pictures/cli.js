#!/usr/bin/env node
/**
 * Looks up a picture for every artist on the songs and writes the picture list the app ships.
 *
 * Usage: node scripts/artist-pictures/cli.js [<songs lyrics.json>] [<output pictures.json>]
 *
 * Defaults: `static/lyrics.json` → `src/lib/data/artist-pictures.json`. Needs the network.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chunks, isMatch, isPhoto, songArtists, toPicture } from './lookup.js';

/** @typedef {import('./lookup.js').Candidate} Candidate */

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');

const [
	input = join(root, 'static/lyrics.json'),
	output = join(root, 'src/lib/data/artist-pictures.json')
] = process.argv.slice(2);

/**
 * Hand-made choices, reviewed like the cleanup lists (ADR 0001): an artist's Sinhala name → the
 * article to take the picture from (`en:Title` or `si:Title`), or null for no picture at all.
 *
 * @type {Record<string, string | null>}
 */
const pages = JSON.parse(readFileSync(join(here, 'lists', 'pages.json'), 'utf8'));

/** Wikimedia asks automated clients to name themselves; it throttles bursts of requests. */
const USER_AGENT =
	'open-song-lyrics-artist-pictures/1.0 (https://github.com/s1n7ax/open-song-lyrics)';
const PAUSE_MS = 1000;
const SMALL_WIDTH = 120;
const LARGE_WIDTH = 330;

const sleep = (/** @type {number} */ ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * GETs a MediaWiki API and returns its JSON, waiting and retrying when it is throttled.
 *
 * @param {string} host
 * @param {Record<string, string>} params
 * @returns {Promise<any>}
 */
async function api(host, params) {
	const url = new URL(`https://${host}/w/api.php`);
	for (const [key, value] of Object.entries({ format: 'json', formatversion: '2', ...params })) {
		url.searchParams.set(key, value);
	}
	for (let attempt = 1; ; attempt++) {
		await sleep(PAUSE_MS);
		const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
		const body = response.ok ? await response.json() : undefined;
		const throttled = response.status === 429 || body?.error?.code === 'ratelimited';
		if (body && !body.error) return body;
		if (!throttled || attempt === 5) {
			throw new Error(`${host}: ${response.status} ${JSON.stringify(body?.error ?? '')}`);
		}
		await sleep(PAUSE_MS * 10 * attempt);
	}
}

/**
 * The articles with these titles on one Wikipedia, keyed by the title asked for (after
 * normalisation and redirects), with their free lead image and wikidata item.
 *
 * @param {'en' | 'si'} wiki
 * @param {string[]} titles
 */
async function articles(wiki, titles) {
	/** @type {Map<string, { wiki: 'en' | 'si'; title: string; image?: string; item?: string; description?: string; disambiguation: boolean }>} */
	const found = new Map();
	for (const batch of chunks(titles, 50)) {
		const { query } = await api(`${wiki}.wikipedia.org`, {
			action: 'query',
			prop: 'pageimages|pageprops|description',
			piprop: 'name',
			pilicense: 'free',
			redirects: '1',
			titles: batch.join('|')
		});
		/** @type {Map<string, string>} */
		const asked = new Map(batch.map((title) => [title, title]));
		for (const { from, to } of [...(query.normalized ?? []), ...(query.redirects ?? [])]) {
			for (const [title, now] of asked) if (now === from) asked.set(title, to);
		}
		for (const page of query.pages ?? []) {
			if (page.missing || page.invalid) continue;
			for (const [title, now] of asked) {
				if (now !== page.title) continue;
				found.set(title, {
					wiki,
					title: page.title,
					image: page.pageprops?.page_image_free,
					item: page.pageprops?.wikibase_item,
					description: wiki === 'en' ? page.description : undefined,
					disambiguation: page.pageprops?.disambiguation !== undefined
				});
			}
		}
	}
	return found;
}

/**
 * English descriptions of Wikidata items, for Sinhala articles, which rarely have their own.
 *
 * @param {string[]} items
 */
async function descriptions(items) {
	/** @type {Map<string, string>} */
	const found = new Map();
	for (const batch of chunks(items, 50)) {
		const { entities } = await api('www.wikidata.org', {
			action: 'wbgetentities',
			props: 'descriptions',
			languages: 'en',
			ids: batch.join('|')
		});
		for (const [id, entity] of Object.entries(entities ?? {})) {
			const value = /** @type {any} */ (entity).descriptions?.en?.value;
			if (value) found.set(id, value);
		}
	}
	return found;
}

/**
 * Commons' thumbnails, page and metadata for files, keyed by file name as the articles name them.
 *
 * @param {string[]} files
 */
async function fileInfo(files) {
	/** @type {Map<string, import('./lookup.js').FileInfo>} */
	const found = new Map();
	for (const batch of chunks(files, 50)) {
		/** @type {Record<number, Map<string, any>>} */
		const byWidth = {};
		for (const width of [SMALL_WIDTH, LARGE_WIDTH]) {
			const { query } = await api('commons.wikimedia.org', {
				action: 'query',
				prop: 'imageinfo',
				iiprop: 'url|extmetadata',
				iiextmetadatafilter: 'Artist|LicenseShortName',
				iiurlwidth: String(width),
				titles: batch.map((file) => `File:${file}`).join('|')
			});
			byWidth[width] = new Map(
				(query.pages ?? []).map((/** @type {any} */ page) => [
					page.title.replace(/^File:/, '').replace(/ /g, '_'),
					page.imageinfo?.[0]
				])
			);
		}
		for (const file of batch) {
			const small = byWidth[SMALL_WIDTH].get(file);
			const large = byWidth[LARGE_WIDTH].get(file);
			if (!small || !large) continue;
			found.set(file, {
				small: small.thumburl ?? small.url,
				large: large.thumburl ?? large.url,
				source: small.descriptionurl,
				artist: small.extmetadata?.Artist?.value,
				licence: small.extmetadata?.LicenseShortName?.value
			});
		}
	}
	return found;
}

const songs = JSON.parse(readFileSync(input, 'utf8'));
const artists = songArtists(songs).filter((artist) => pages[artist.name_si] !== null);
for (const name of Object.keys(pages)) {
	if (!artists.some((artist) => artist.name_si === name) && pages[name] !== null) {
		console.warn(`lists/pages.json names ${name}, who is on no song`);
	}
}

/** @param {'en' | 'si'} wiki */
const chosenOn = (wiki) =>
	Object.values(pages)
		.filter((page) => page?.startsWith(`${wiki}:`))
		.map((page) => /** @type {string} */ (page).slice(3));

console.log(`Looking up ${artists.length} artists…`);
const english = await articles('en', [
	...new Set([...artists.map((a) => a.name_en), ...chosenOn('en')])
]);
const sinhala = await articles('si', [
	...new Set([...artists.map((a) => a.name_si), ...chosenOn('si')])
]);
const items = [...sinhala.values()].map((page) => page.item).filter((item) => item !== undefined);
const wikidata = await descriptions(/** @type {string[]} */ (items));
for (const page of sinhala.values()) page.description = page.item && wikidata.get(page.item);

/** @type {{ artist: import('./lookup.js').SongArtist; candidate: import('./lookup.js').Candidate }[]} */
const chosen = [];
/** @type {string[]} */
const rejected = [];
for (const artist of artists) {
	const page = pages[artist.name_si];
	if (page) {
		const candidate = (page.startsWith('en:') ? english : sinhala).get(page.slice(3));
		if (isPhoto(candidate?.image))
			chosen.push({ artist, candidate: /** @type {Candidate} */ (candidate) });
		else console.warn(`lists/pages.json: ${page} for ${artist.name_si} has no free lead photo`);
		continue;
	}
	const candidates = [english.get(artist.name_en), sinhala.get(artist.name_si)];
	const match = candidates.find((candidate) => candidate && isMatch(candidate));
	if (match) {
		chosen.push({ artist, candidate: match });
		continue;
	}
	for (const candidate of candidates) {
		if (isPhoto(candidate?.image)) {
			rejected.push(
				`${artist.name_si} (${artist.name_en}) → ${candidate.wiki}:${candidate.title}: ${candidate.description ?? 'no description'}${candidate.disambiguation ? ', disambiguation' : ''}`
			);
		}
	}
}

const files = await fileInfo([
	...new Set(chosen.map(({ candidate }) => /** @type {string} */ (candidate.image)))
]);
const pictures = chosen
	.map(({ artist, candidate }) => {
		const file = files.get(/** @type {string} */ (candidate.image));
		return file ? toPicture(artist, candidate, file) : null;
	})
	.filter((picture) => picture !== null)
	.sort((a, b) => (a.name_si < b.name_si ? -1 : a.name_si > b.name_si ? 1 : 0));

writeFileSync(output, JSON.stringify(pictures, null, '\t') + '\n');
console.log(`${pictures.length} of ${artists.length} artists have a picture; wrote ${output}`);
if (rejected.length > 0) {
	console.log(
		`\nArticles with a free photo that do not pass the musician check (add the right ones to lists/pages.json):`
	);
	for (const line of rejected) console.log(`  ${line}`);
}
