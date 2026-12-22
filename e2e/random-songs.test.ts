import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Song } from '../src/state/songs.svelte';

/**
 * The empty song search lists 10 random songs, a new set on every app open, the same set while the
 * app stays open, and a shuffle button that swaps them (issue #27).
 */

const songs: Song[] = JSON.parse(
	readFileSync(new URL('../static/lyrics.json', import.meta.url), 'utf8')
);

const SEARCH = 'Search songs, artists or lyrics';

test.beforeEach(async ({ page }) => {
	// Artist pictures come from Wikimedia Commons; keep the test off the network.
	await page.route(/wikimedia\.org/, (route) => route.abort());
	await page.goto('/');
	await page.getByRole('button', { name: 'Download' }).click();
	await expect(page.getByLabel(SEARCH)).toBeVisible({ timeout: 60_000 });
});

/** The text of every song card on screen, in order, once there are 10. */
async function listedSongs(page: Page): Promise<string[]> {
	const cards = page.locator('[data-scroll-area-viewport] article');
	await expect(cards).toHaveCount(10);
	return cards.allInnerTexts();
}

/** The titles of the song cards on screen, in order. */
const listedTitles = (page: Page) =>
	page.locator('[data-scroll-area-viewport] article h3').allInnerTexts();

/** The titles of the corpus's first 10 songs: what the empty search listed before. */
const firstTitles = songs.slice(0, 10).map((song) => song.track_name_si.trim());

test('every app open lists a new set of songs', async ({ page }) => {
	const first = await listedSongs(page);
	expect(await listedTitles(page)).not.toEqual(firstTitles);

	await page.reload();
	await expect(page.getByLabel(SEARCH)).toBeVisible({ timeout: 30_000 });
	const second = await listedSongs(page);
	expect(await listedTitles(page)).not.toEqual(firstTitles);

	expect(second).not.toEqual(first);
});

test('the set stays through a switch to artists and back', async ({ page }) => {
	const before = await listedSongs(page);
	await page.getByRole('link', { name: 'Artists', exact: true }).click();
	await expect(page.getByLabel('Filter artists')).toBeVisible();
	await page.getByRole('link', { name: 'Songs', exact: true }).click();
	expect(await listedSongs(page)).toEqual(before);
});

test('the set stays through typing a search and clearing it', async ({ page }) => {
	const before = await listedSongs(page);
	const shuffle = page.getByRole('button', { name: 'Shuffle' });
	await expect(shuffle).toBeVisible();

	await page.getByLabel(SEARCH).fill(songs[0].track_name_si);
	await expect(shuffle).toBeHidden();
	await expect(page.getByRole('heading', { name: 'Title results' })).toBeVisible();

	await page.getByRole('button', { name: 'Clear' }).click();
	expect(await listedSongs(page)).toEqual(before);
	await expect(shuffle).toBeVisible();
});

test('the shuffle button lists 10 other songs', async ({ page }) => {
	const before = await listedSongs(page);
	await page.getByRole('button', { name: 'Shuffle' }).click();
	await expect.poll(() => listedSongs(page)).not.toEqual(before);
	const after = await listedSongs(page);
	for (const card of after) expect(before).not.toContain(card);
});
