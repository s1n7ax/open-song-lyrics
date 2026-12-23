import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Song } from '../src/state/songs.svelte';

/** Favorites and playlists (issue #21): saved on the device, kept through reloads and Refresh Songs. */

const songs: Song[] = JSON.parse(
	readFileSync(new URL('../static/lyrics.json', import.meta.url), 'utf8')
);

/** Three songs whose Sinhala titles no other song shares, so a search finds each one alone. */
const [first, second, third] = (() => {
	const titles = new Map<string, number>();
	for (const song of songs)
		titles.set(song.track_name_si, (titles.get(song.track_name_si) ?? 0) + 1);
	return songs.filter((song) => titles.get(song.track_name_si) === 1 && song.artists?.length);
})().map((song) => song.track_name_si);

test.beforeEach(async ({ page }) => {
	// Artist pictures come from Wikimedia Commons; keep the test off the network.
	await page.route(/wikimedia\.org/, (route) => route.abort());
	await page.goto('/');
	await page.getByRole('button', { name: 'Download' }).click();
	await expect(page.getByLabel('Search songs, artists or lyrics')).toBeVisible({ timeout: 60_000 });
});

/**
 * Runs a read-write transaction on the `playlists` store in the page and waits until it is
 * done, emptying the store first if `clear`.
 */
const playlistsTransaction = (page: Page, clear = false) =>
	page.evaluate(
		(clear) =>
			new Promise<void>((resolve, reject) => {
				const open = indexedDB.open('open_lyrics');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const tx = open.result.transaction('playlists', 'readwrite');
					if (clear) tx.objectStore('playlists').clear();
					tx.oncomplete = () => (open.result.close(), resolve());
					tx.onerror = tx.onabort = () => (open.result.close(), reject(tx.error));
				};
			}),
		clear
	);

/**
 * Loads `url`, or reloads the page when there is none, once every playlist change made so far
 * is in the browser's database. Every page load after the first goes through here.
 *
 * The app shows a change at once and writes it a moment later (`PlaylistState.save`), so a page
 * load right after a tap can drop that write (issue #25). IndexedDB starts read-write
 * transactions on the same store in the order they were created, across connections too, so an
 * empty one on `playlists` completes only after the app's pending writes have completed.
 */
async function navigate(page: Page, url?: string) {
	await playlistsTransaction(page);
	await (url === undefined ? page.reload() : page.goto(url));
}

/**
 * Holds back every playlist change the app writes from now on, until the returned function is
 * called: a transaction kept open on `playlists` makes the app's own wait in line behind it.
 */
async function holdPlaylistWrites(page: Page) {
	const release = await page.evaluateHandle(
		() =>
			new Promise<() => void>((resolve, reject) => {
				const open = indexedDB.open('open_lyrics');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const store = open.result.transaction('playlists', 'readwrite').objectStore('playlists');
					let held = true;
					// A transaction stays open for as long as it is given another request.
					const keepOpen = () => {
						if (held) store.count().onsuccess = keepOpen;
						else open.result.close();
					};
					keepOpen();
					resolve(() => (held = false));
				};
			})
	);
	return () => release.evaluate((release) => release());
}

/** Makes every playlist change the app writes fail, until the page is loaded again. */
const failPlaylistWrites = (page: Page) =>
	page.evaluate(() => {
		const put = IDBObjectStore.prototype.put;
		IDBObjectStore.prototype.put = function (...args) {
			const request = put.apply(this, args);
			this.transaction.abort();
			return request;
		};
	});

/** Reloads the page and waits until it has read the songs back from the browser's database. */
async function reload(page: Page) {
	await navigate(page);
	await expect(page.getByRole('navigation', { name: 'Search' })).toBeVisible({ timeout: 30_000 });
}

/** Opens a song's lyrics from song search. */
async function openSong(page: Page, title: string) {
	await navigate(page, '/');
	await page.getByLabel('Search songs, artists or lyrics').fill(title);
	await page.getByRole('heading', { name: title, exact: true }).first().click();
	const dialog = page.getByRole('alertdialog');
	await expect(dialog.getByRole('heading', { name: title, exact: true })).toBeVisible();
	return dialog;
}

/** Opens a song and ticks the playlist in the Add to playlist sheet, creating it if `create`. */
async function addToPlaylist(page: Page, title: string, playlist: string, create = false) {
	const dialog = await openSong(page, title);
	await dialog.getByRole('button', { name: 'Add to playlist' }).click();
	const sheet = dialog.getByRole('dialog', { name: 'Add to playlist' });
	if (create) {
		await sheet.getByLabel('New playlist name').fill(playlist);
		await sheet.getByRole('button', { name: 'Create' }).click();
	} else {
		await sheet.getByRole('checkbox', { name: new RegExp(playlist) }).click();
	}
	await expect(sheet.getByRole('checkbox', { name: new RegExp(playlist) })).toBeChecked();
	await sheet.getByRole('button', { name: 'Done' }).click();
	await expect(sheet).toBeHidden();
	await dialog.getByRole('button', { name: 'Close', exact: true }).click();
	await expect(dialog).toBeHidden();
}

async function openPlaylists(page: Page) {
	await navigate(page, '/');
	await page.getByRole('link', { name: 'Playlists' }).click();
}

async function openPlaylist(page: Page, name: string) {
	await openPlaylists(page);
	await page.getByRole('link', { name: new RegExp(`^${name}`) }).click();
	await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}

/** The titles in the open playlist, in order. */
const playlistTitles = (page: Page) =>
	page.getByRole('list', { name: /^Songs in/ }).locator('li h3');

/** Downloads the songs again from the Refresh Songs page. */
async function refreshSongs(page: Page) {
	await navigate(page, '/#download');
	await page.getByRole('button', { name: 'Download' }).click();
	await expect(page.getByLabel('Search songs, artists or lyrics')).toBeVisible({ timeout: 60_000 });
}

test('Favorite is one tap on the lyrics, and a second tap removes it', async ({ page }) => {
	const dialog = await openSong(page, first);
	const favorite = dialog.getByRole('button', { name: 'Favorite' });
	await expect(favorite).toHaveAttribute('aria-pressed', 'false');
	await favorite.click();
	await expect(favorite).toHaveAttribute('aria-pressed', 'true');

	await reload(page);
	await openPlaylists(page);
	await expect(page.getByRole('link', { name: /^Favorites/ })).toContainText('1 song');

	const again = (await openSong(page, first)).getByRole('button', { name: 'Favorite' });
	await expect(again).toHaveAttribute('aria-pressed', 'true');
	await again.click();
	await expect(again).toHaveAttribute('aria-pressed', 'false');
	await openPlaylists(page);
	await expect(page.getByRole('link', { name: /^Favorites/ })).toContainText('0 songs');
});

test('songs saved and arranged in a playlist stay, through reloads and Refresh Songs', async ({
	page
}) => {
	await addToPlaylist(page, first, 'Wedding', true);
	await addToPlaylist(page, second, 'Wedding');
	await addToPlaylist(page, third, 'Wedding');

	// Adding a song again does not add it twice: the sheet shows it is in, and a tap takes it out.
	const dialog = await openSong(page, first);
	await dialog.getByRole('button', { name: 'Add to playlist' }).click();
	await expect(dialog.getByRole('checkbox', { name: /Wedding/ })).toBeChecked();
	await expect(dialog.getByRole('checkbox', { name: /Wedding/ })).toContainText('3 songs');
	await dialog.getByRole('checkbox', { name: /Favorites/ }).click();
	await page.keyboard.press('Escape');
	await expect(dialog.getByRole('dialog', { name: 'Add to playlist' })).toBeHidden();
	await expect(dialog, 'Escape shuts only the sheet').toBeVisible();

	// Favorites first, then the user's playlists, with their song counts.
	await openPlaylists(page);
	const links = page.getByRole('link', { name: /songs?$/ });
	await expect(links).toHaveText([/Favorites\s*1 song/, /Wedding\s*3 songs/]);

	await openPlaylist(page, 'Wedding');
	await expect(playlistTitles(page)).toHaveText([first, second, third]);

	// Drag the third song's handle onto the first song.
	const handle = page.getByRole('button', { name: `Move ${third}`, exact: true });
	const target = page
		.getByRole('list', { name: /^Songs in/ })
		.locator('li')
		.first();
	const from = (await handle.boundingBox())!;
	const to = (await target.boundingBox())!;
	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(from.x + from.width / 2, to.y + to.height / 3, { steps: 10 });
	await page.mouse.up();
	await expect(playlistTitles(page)).toHaveText([third, first, second]);

	// Or with the keyboard: the second song moves up.
	await page.getByRole('button', { name: `Move ${first}`, exact: true }).focus();
	await page.keyboard.press('ArrowUp');
	await expect(playlistTitles(page)).toHaveText([first, third, second]);

	await reload(page);
	await expect(playlistTitles(page)).toHaveText([first, third, second]);

	await refreshSongs(page);
	await openPlaylist(page, 'Wedding');
	await expect(playlistTitles(page)).toHaveText([first, third, second]);

	// Tapping a song card opens its lyrics.
	await playlistTitles(page).nth(1).click();
	await expect(
		page.getByRole('alertdialog').getByRole('heading', { name: third, exact: true })
	).toBeVisible();
	await page.keyboard.press('Escape');

	// Removing a song takes it out of this playlist only.
	await page.getByRole('button', { name: `Remove ${first} from Wedding` }).click();
	await expect(playlistTitles(page)).toHaveText([third, second]);
	await openPlaylist(page, 'Favorites');
	await expect(playlistTitles(page)).toHaveText([first]);
});

test('a playlist can be renamed and deleted; Favorites cannot', async ({ page }) => {
	await openPlaylist(page, 'Favorites');
	await expect(page.getByRole('button', { name: 'Rename' })).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0);

	await openPlaylists(page);
	await page.getByLabel('New playlist name').fill('Party');
	await page.getByRole('button', { name: 'New playlist' }).click();
	await page.getByLabel('New playlist name').fill(' party ');
	await page.getByRole('button', { name: 'New playlist' }).click();
	await expect(page.getByRole('alert')).toHaveText('A playlist with this name already exists.');

	await openPlaylist(page, 'Party');
	await page.getByRole('button', { name: 'Rename' }).click();
	const rename = page.getByRole('alertdialog', { name: 'Rename playlist' });
	await rename.getByLabel('Name').fill('Birthday');
	await rename.getByRole('button', { name: 'Save' }).click();
	await expect(rename).toBeHidden();
	await expect(page.getByRole('heading', { name: 'Birthday', exact: true })).toBeVisible();

	await page.getByRole('button', { name: 'Delete' }).click();
	const confirm = page.getByRole('alertdialog', { name: 'Delete this playlist?' });
	await expect(confirm).toBeVisible();
	await confirm.getByRole('button', { name: 'Cancel' }).click();
	await expect(confirm).toBeHidden();
	await expect(page.getByRole('heading', { name: 'Birthday', exact: true })).toBeVisible();

	await page.getByRole('button', { name: 'Delete' }).click();
	await confirm.getByRole('button', { name: 'Delete' }).click();
	await expect(page).toHaveURL(/#playlists$/);
	await expect(page.getByRole('link', { name: /^Birthday/ })).toHaveCount(0);
	await expect(page.getByRole('link', { name: /^Favorites/ })).toBeVisible();
});

/** The two places with a "New playlist name" box. Each opens its place and finds its parts. */
const newPlaylistForms = {
	'the Playlists screen': async (page: Page) => {
		await openPlaylists(page);
		return {
			box: page.getByLabel('New playlist name'),
			add: page.getByRole('button', { name: 'New playlist' }),
			playlist: (name: string) => page.getByRole('link', { name: new RegExp(`^${name}`) }),
			/** The new playlist's song count once everything is saved: the sheet adds its song. */
			saved: '0 songs'
		};
	},
	'the Add to playlist sheet': async (page: Page) => {
		const dialog = await openSong(page, first);
		await dialog.getByRole('button', { name: 'Add to playlist' }).click();
		const sheet = dialog.getByRole('dialog', { name: 'Add to playlist' });
		return {
			box: sheet.getByLabel('New playlist name'),
			add: sheet.getByRole('button', { name: 'Create' }),
			playlist: (name: string) => sheet.getByRole('checkbox', { name: new RegExp(`^${name}`) }),
			saved: '1 song'
		};
	}
};

for (const [place, openForm] of Object.entries(newPlaylistForms)) {
	test(`${place} keeps a name typed while the last playlist is being saved`, async ({ page }) => {
		const { box, add, playlist, saved } = await openForm(page);
		const release = await holdPlaylistWrites(page);
		await box.fill('Party');
		await add.click();
		await expect(playlist('Party'), 'shown before it is saved').toBeVisible();
		await expect(box, 'emptied before the playlist is saved').toHaveValue('');

		await box.fill('Wedding');
		await release();
		// The sheet writes twice: the playlist, then the song in it. Wait for both.
		await expect(playlist('Party')).toContainText(saved);
		await playlistsTransaction(page);
		await expect(box).toHaveValue('Wedding');

		await add.click();
		await expect(playlist('Wedding')).toContainText(saved);
		await expect(playlist('Party')).toContainText(saved);
	});

	test(`${place} gives back the name of a playlist it cannot save`, async ({ page }) => {
		const { box, add, playlist } = await openForm(page);
		await failPlaylistWrites(page);
		await box.fill('Party');
		await add.click();
		await expect(box).toHaveValue('Party');
		await expect(playlist('Party')).toHaveCount(0);

		// Unless another name was typed meanwhile.
		const release = await holdPlaylistWrites(page);
		await add.click();
		await expect(box).toHaveValue('');
		await box.fill('Wedding');
		await release();
		await expect(playlist('Party')).toHaveCount(0);
		await expect(box).toHaveValue('Wedding');
	});
}

test('a song the refreshed songs no longer have is shown as no longer available', async ({
	page
}) => {
	await addToPlaylist(page, first, 'Wedding', true);
	await addToPlaylist(page, second, 'Wedding');

	// The next songs file drops the first song. The service worker fetches it, so route the
	// whole context, not just the page.
	await page.context().route('**/lyrics.json', (route) =>
		route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify(songs.filter((song) => song.track_name_si !== first))
		})
	);
	await refreshSongs(page);

	await openPlaylist(page, 'Wedding');
	const gone = page
		.getByRole('list', { name: /^Songs in/ })
		.locator('li')
		.first();
	await expect(gone).toContainText(first);
	await expect(gone).toContainText('No longer available');
	await expect(playlistTitles(page)).toHaveText([first, second]);

	await page.getByRole('button', { name: `Remove ${first} from Wedding` }).click();
	await expect(playlistTitles(page)).toHaveText([second]);
});

test('playlists export to a file and import again, adding and losing nothing', async ({
	page
}, testInfo) => {
	await addToPlaylist(page, first, 'Wedding', true);
	await addToPlaylist(page, second, 'Wedding');
	await (await openSong(page, third)).getByRole('button', { name: 'Favorite' }).click();

	await openPlaylists(page);
	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Export playlists' }).click();
	const file = testInfo.outputPath('playlists.json');
	await (await download).saveAs(file);
	expect((await download).suggestedFilename()).toMatch(
		/^open-song-lyrics-playlists-\d{4}-\d\d-\d\d\.json$/
	);
	const exported = JSON.parse(readFileSync(file, 'utf8'));
	expect(exported.playlists.map((p: { name: string }) => p.name)).toEqual(['Favorites', 'Wedding']);

	// A file that is not a playlist export is refused and changes nothing.
	const bad = testInfo.outputPath('not-playlists.json');
	writeFileSync(bad, '{"hello": "world"}');
	await page.getByLabel('Playlist file').setInputFiles(bad);
	await expect(page.getByRole('status')).toHaveText(/not a playlist file/);
	await expect(page.getByRole('link', { name: /songs?$/ })).toHaveText([
		/Favorites\s*1 song/,
		/Wedding\s*2 songs/
	]);

	// A browser with no playlists: importing recreates them all, in the same order.
	await playlistsTransaction(page, true);
	await reload(page);
	await expect(page.getByRole('link', { name: /songs?$/ })).toHaveText([/Favorites\s*0 songs/]);
	await page.getByLabel('Playlist file').setInputFiles(file);
	await expect(page.getByRole('status')).toHaveText(/Imported/);
	await openPlaylist(page, 'Wedding');
	await expect(playlistTitles(page)).toHaveText([first, second]);

	// Where playlists exist: the file adds to them and nothing on the device is lost.
	await page.getByRole('button', { name: `Remove ${first} from Wedding` }).click();
	await addToPlaylist(page, third, 'Wedding');
	await openPlaylists(page);
	await page.getByLabel('Playlist file').setInputFiles(file);
	await expect(page.getByRole('status')).toHaveText(/Imported/);
	await openPlaylist(page, 'Wedding');
	await expect(playlistTitles(page)).toHaveText([second, third, first]);
	await openPlaylist(page, 'Favorites');
	await expect(playlistTitles(page)).toHaveText([third]);
});

test('saving works offline, and playlists are there after reopening offline', async ({ page }) => {
	// The service worker keeps the app once it has served it, so it opens without a network.
	await page.evaluate(() => navigator.serviceWorker.ready);
	await reload(page);
	await expect(page.getByLabel('Search songs, artists or lyrics')).toBeVisible();
	await page.context().setOffline(true);
	await addToPlaylist(page, first, 'Offline', true);
	await (await openSong(page, second)).getByRole('button', { name: 'Favorite' }).click();

	await reload(page);
	await openPlaylists(page);
	await expect(page.getByRole('link', { name: /songs?$/ })).toHaveText([
		/Favorites\s*1 song/,
		/Offline\s*1 song/
	]);
	await page.context().setOffline(false);
});

test('nothing about playlists leaves the device', async ({ page }) => {
	const requests: string[] = [];
	page.on('request', (request) => {
		if (request.method() !== 'GET') requests.push(`${request.method()} ${request.url()}`);
	});
	await addToPlaylist(page, first, 'Wedding', true);
	await (await openSong(page, first)).getByRole('button', { name: 'Favorite' }).click();
	await openPlaylist(page, 'Wedding');
	expect(requests).toEqual([]);
});
