import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { artistHash, groupArtists } from '../src/lib/utils/artists';
import type { Song } from '../src/state/songs.svelte';

/**
 * Every screen taller than the window scrolls its list, on a phone (touch swipe) and on a desktop
 * (mouse wheel), while the header and the search box stay put (issue #17).
 */

const songs: Song[] = JSON.parse(
	readFileSync(new URL('../static/lyrics.json', import.meta.url), 'utf8')
);

/** The artist with the most songs, so their page is longer than any window. */
const busiestArtist = groupArtists(songs).reduce((a, b) =>
	b.songs.length > a.songs.length ? b : a
);

/** The song with the most lyric lines among those whose title no other song shares. */
const longestSong = (() => {
	const titles = new Map<string, number>();
	for (const song of songs)
		titles.set(song.track_name_si, (titles.get(song.track_name_si) ?? 0) + 1);
	const lineCount = (song: Song) => song.lyrics.flat().length;
	return songs
		.filter((song) => titles.get(song.track_name_si) === 1)
		.reduce((a, b) => (lineCount(b) > lineCount(a) ? b : a));
})();

const VIEWPORT = '[data-scroll-area-viewport]';

const scrollTop = (viewport: Locator) => viewport.evaluate((el) => el.scrollTop);

/** Positions on screen, to check they did not move while the list scrolled. */
const positions = (locators: Locator[]) =>
	Promise.all(locators.map(async (l) => (await l.boundingBox())?.y));

/**
 * One real scroll gesture over the part of `target` that is on screen: a finger swipe up on a
 * phone, a mouse wheel turn on a desktop.
 */
async function scrollGesture(page: Page, isMobile: boolean, target: Locator) {
	const box = await target.boundingBox();
	if (!box) throw new Error('The scroll area is not on screen');
	const window = page.viewportSize()!;
	const top = Math.max(box.y, 0);
	const bottom = Math.min(box.y + box.height, window.height);
	const x = box.x + box.width / 2;

	if (!isMobile) {
		await page.mouse.move(x, (top + bottom) / 2);
		await page.mouse.wheel(0, 400);
		return;
	}

	// Playwright has no touch swipe; send the raw touch events, as a finger would.
	const cdp = await page.context().newCDPSession(page);
	const from = bottom - 20;
	const to = top + 20;
	const steps = 10;
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from }] });
	for (let i = 1; i <= steps; i++) {
		const y = from + ((to - from) * i) / steps;
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
	}
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await cdp.detach();
}

/**
 * A gesture moves the list, the things in `fixed` keep their place on screen, and the end of the
 * list can be scrolled to, bringing `lastItem` fully into the window.
 */
async function expectScrolls(
	page: Page,
	isMobile: boolean,
	viewport: Locator,
	fixed: Locator[],
	lastItem: Locator
) {
	await expect(viewport).toBeVisible();
	// A late font swap would reflow the header and look like it moved.
	await page.evaluate(() => document.fonts.ready);

	// So would a popup still sliding in (its open transition is a Web Animation).
	await page.evaluate(() =>
		Promise.all(
			document
				.getAnimations()
				.filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
				.map((animation) => animation.finished)
		)
	);

	const before = await positions(fixed);
	expect(await scrollTop(viewport)).toBe(0);

	await scrollGesture(page, isMobile, viewport);

	await expect.poll(() => scrollTop(viewport)).toBeGreaterThan(0);
	expect(await positions(fixed)).toEqual(before);

	await viewport.evaluate((el) => (el.scrollTop = el.scrollHeight));
	await expect(lastItem).toBeInViewport({ ratio: 1 });
	expect(await positions(fixed)).toEqual(before);
}

test.beforeEach(async ({ page }) => {
	// Artist pictures come from Wikimedia Commons; keep the test off the network.
	await page.route(/wikimedia\.org/, (route) => route.abort());
	await page.goto('/');
	await page.getByRole('button', { name: 'Download' }).click();
	await expect(page.getByLabel('Search songs, artists or lyrics')).toBeVisible({ timeout: 60_000 });
});

test('song search scrolls its results', async ({ page, isMobile }) => {
	await expectScrolls(
		page,
		isMobile,
		page.locator(VIEWPORT),
		[
			page.locator('header').first(),
			page.getByRole('navigation', { name: 'Search' }),
			page.getByLabel('Search songs, artists or lyrics')
		],
		page.getByRole('button', { name: /Request it/ })
	);
});

test('artist search scrolls the artist list', async ({ page, isMobile }) => {
	await page.getByRole('link', { name: 'Artists' }).click();
	const viewport = page.locator(VIEWPORT);
	await expectScrolls(
		page,
		isMobile,
		viewport,
		[
			page.locator('header').first(),
			page.getByRole('navigation', { name: 'Search' }),
			page.getByLabel('Filter artists')
		],
		viewport.locator('li').last()
	);
});

test("an artist's page scrolls their songs", async ({ page, isMobile }) => {
	await page.goto(`/${artistHash(busiestArtist.name_si)}`);
	const viewport = page.locator(VIEWPORT);
	await expectScrolls(
		page,
		isMobile,
		viewport,
		[
			page.locator('header').first(),
			page.getByRole('navigation', { name: 'Search' }),
			page.getByRole('heading', { name: busiestArtist.name_si })
		],
		viewport.locator('article').last()
	);
});

/** Opens the longest song's lyrics popup and waits for its title. */
async function openLongestSong(page: Page) {
	await page.getByLabel('Search songs, artists or lyrics').fill(longestSong.track_name_si);
	await page.getByRole('heading', { name: longestSong.track_name_si, exact: true }).first().click();
	const dialog = page.getByRole('alertdialog');
	await expect(dialog.getByRole('heading', { name: longestSong.track_name_si })).toBeVisible();
	return dialog;
}

test('the lyrics popup scrolls a long song', async ({ page, isMobile }) => {
	const dialog = await openLongestSong(page);
	const viewport = dialog.locator(VIEWPORT);
	const close = dialog.getByRole('button', { name: 'Close', exact: true });

	// One close button, the ✕, and no Copy button (issue #22). Beside it: Favorite and Add to
	// playlist, which stay put while the lyrics scroll.
	const corner = [
		close,
		dialog.getByRole('button', { name: 'Favorite' }),
		dialog.getByRole('button', { name: 'Add to playlist' })
	];
	// A song with a recording has its play button too, with its title.
	const play = dialog.getByRole('button', { name: 'Play', exact: true });
	await expect(dialog.getByRole('button')).toHaveCount(corner.length + (await play.count()));
	await expect(dialog.getByRole('button', { name: /close/i })).toHaveCount(1);
	await expect(dialog.getByRole('button', { name: 'Copy' })).toHaveCount(0);

	await expectScrolls(page, isMobile, viewport, corner, dialog.locator('p').last());
	for (const button of corner) await expect(button).toBeInViewport({ ratio: 1 });

	// No bar is left below the lyrics: they run to the popup's bottom edge.
	const dialogBox = (await dialog.boundingBox())!;
	const viewportBox = (await viewport.boundingBox())!;
	expect(viewportBox.y + viewportBox.height).toBeCloseTo(dialogBox.y + dialogBox.height, 0);
});

test('the ✕ closes the lyrics popup', async ({ page }) => {
	const dialog = await openLongestSong(page);
	await dialog.getByRole('button', { name: 'Close', exact: true }).click();
	await expect(dialog).toBeHidden();
});

test('Escape closes the lyrics popup', async ({ page }) => {
	const dialog = await openLongestSong(page);
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
});

test('clicking outside the lyrics popup closes it on a big screen', async ({ page, isMobile }) => {
	test.skip(isMobile, 'On a phone the popup fills the screen; there is no outside to click.');
	const dialog = await openLongestSong(page);
	const box = (await dialog.boundingBox())!;
	// The dialog library ignores outside clicks for the first 100ms after opening, so click
	// again while the popup is still open. Once it closes, nothing more is clicked.
	await expect(async () => {
		if (await dialog.isVisible()) await page.mouse.click(box.x / 2, box.y + box.height / 2);
		await expect(dialog).toBeHidden({ timeout: 1_000 });
	}).toPass({ timeout: 5_000 });
});
