/// <reference types="@sveltejs/kit" />
import { build, files, version } from '$service-worker';
import { isCommonsFile } from '$lib/utils/wikimedia';
import { isYouTube } from '$lib/player/youtube';

// Create a unique cache name for this deployment
const CACHE = `cache-${version}`;

// The songs file is large and kept in IndexedDB once downloaded, so it is not precached on every
// deploy; Refresh Songs fetches it from the network (falling back to the cache when offline).
const SONGS_FILE = '/lyrics.json';

// Artist pictures load from Wikimedia Commons. Each one seen online is kept in its own cache, which
// outlives app updates, so it still shows offline; pictures never seen are not fetched ahead.
const PICTURES = 'artist-pictures';

const ASSETS = [
	...build, // the app itself
	...files.filter((file) => !file.endsWith(SONGS_FILE)) // everything else in `static`
];

self.addEventListener('install', (event) => {
	// Create a new cache and add all files to it
	async function addFilesToCache() {
		const cache = await caches.open(CACHE);
		await cache.addAll(ASSETS);
	}

	event.waitUntil(addFilesToCache());
});

self.addEventListener('activate', (event) => {
	// Remove previous cached data from disk
	async function deleteOldCaches() {
		for (const key of await caches.keys()) {
			if (key !== CACHE && key !== PICTURES) await caches.delete(key);
		}
	}

	event.waitUntil(deleteOldCaches());
});

self.addEventListener('fetch', (event) => {
	// ignore POST requests etc
	if (event.request.method !== 'GET') return;

	const url = new URL(event.request.url);

	// The player's script must come from YouTube each time, and never be kept.
	if (isYouTube(url)) return;

	// Cache first: a picture's address names one file version, so a kept copy never goes stale.
	// When it is neither kept nor reachable the request fails and the app shows the placeholder.
	async function respondWithPicture() {
		const cache = await caches.open(PICTURES);
		const kept = await cache.match(event.request);
		if (kept) return kept;

		const response = await fetch(event.request);
		// Only readable (CORS) responses are kept; an opaque one could hide an error.
		if (response.status === 200 && response.type === 'cors') {
			await cache.put(event.request, response.clone());
		}
		return response;
	}

	if (isCommonsFile(url)) {
		event.respondWith(respondWithPicture());
		return;
	}

	async function respond() {
		const cache = await caches.open(CACHE);

		// `build`/`files` can always be served from the cache
		if (ASSETS.includes(url.pathname)) {
			const response = await cache.match(url.pathname);

			if (response) {
				return response;
			}
		}

		// for everything else, try the network first, but
		// fall back to the cache if we're offline
		try {
			const response = await fetch(event.request);

			// if we're offline, fetch can return a value that is not a Response
			// instead of throwing - and we can't pass this non-Response to respondWith
			if (!(response instanceof Response)) {
				throw new Error('invalid response from fetch');
			}

			if (response.status === 200) {
				cache.put(event.request, response.clone());
			}

			return response;
		} catch (err) {
			const response = await cache.match(event.request);

			if (response) {
				return response;
			}

			// if there's no cache, then just error out
			// as there is nothing we can do to respond to this request
			throw err;
		}
	}

	event.respondWith(respond());
});
