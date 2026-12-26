import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { songKey } from '../src/lib/playlists/playlists';
import type { Song } from '../src/state/songs.svelte';

/**
 * Playing a song from YouTube (issue #34). YouTube refuses to play for servers, so its script is
 * replaced by a stand-in with the same functions; no test reaches YouTube.
 */

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const songs: Song[] = read('../static/lyrics.json');
const recordings: Record<string, string> = read('../src/lib/data/recordings.json');

/** Songs whose title no other song's title contains, so a search lists each one first. */
const findable = (() => {
	const titles = new Map<string, number>();
	for (const song of songs)
		titles.set(song.track_name_si, (titles.get(song.track_name_si) ?? 0) + 1);
	return songs.filter((song) => titles.get(song.track_name_si) === 1 && song.artists?.length);
})();
const byLength = (a: Song, b: Song) => b.lyrics.flat().length - a.lyrics.flat().length;
const [first, second] = findable.filter((song) => songKey(song) in recordings).sort(byLength);
const unmatched = findable.find((song) => !(songKey(song) in recordings))!;

/** What the stand-in does and has been told; `window.fake` in the page. */
interface Fake {
	mode: 'play' | 'blocked' | 'error';
	videoId: string;
	playing: boolean;
	time: number;
	volume: number;
	muted: boolean;
	created: number;
	/** Milliseconds before the player is ready. */
	readyDelay: number;
	unblock: () => void;
}
declare global {
	interface Window {
		fake: Fake;
	}
}

const LENGTH = 200;

/** Runs in the page in place of YouTube's script. */
const STAND_IN = `
	window.YT = {
		Player: class {
			constructor(element, options) {
				this.events = options.events;
				this.frame = document.createElement('iframe');
				this.frame.title = 'stand-in video';
				this.frame.style = 'width:100%;height:100%;border:0;background:teal';
				element.replaceWith(this.frame);
				const fake = window.fake;
				fake.created++;
				fake.videoId = options.videoId;
				fake.unblock = () => { fake.mode = 'play'; this.playVideo(); };
				this.timer = setInterval(() => {
					if (fake.playing) fake.time = Math.min(fake.time + 0.05, ${LENGTH});
				}, 50);
				// Like YouTube's, it has its functions only once it is ready.
				const names = ['playVideo', 'pauseVideo', 'loadVideoById', 'seekTo', 'getCurrentTime', 'getDuration', 'mute', 'unMute', 'setVolume'];
				for (const name of names) this[name] = undefined;
				setTimeout(() => {
					for (const name of names) delete this[name];
					this.events.onReady({});
				}, fake.readyDelay);
			}
			tell(state) { setTimeout(() => this.events.onStateChange({ data: state }), 0); }
			playVideo() {
				const fake = window.fake;
				if (fake.mode === 'blocked') return void this.events.onAutoplayBlocked({});
				if (fake.mode === 'error') return void this.events.onError({ data: 150 });
				fake.playing = true;
				this.tell(1);
			}
			pauseVideo() { window.fake.playing = false; this.tell(2); }
			loadVideoById(id) { window.fake.videoId = id; window.fake.time = 0; this.playVideo(); }
			seekTo(seconds) { window.fake.time = seconds; }
			getCurrentTime() { return window.fake.time; }
			getDuration() { return ${LENGTH}; }
			mute() { window.fake.muted = true; }
			unMute() { window.fake.muted = false; }
			setVolume(volume) { window.fake.volume = volume; }
			destroy() { clearInterval(this.timer); window.fake.playing = false; this.frame.remove(); }
		}
	};
	window.onYouTubeIframeAPIReady();
`;

let youTubeRequests: string[];

test.beforeEach(async ({ page, context }) => {
	youTubeRequests = [];
	// On the context, so requests the service worker makes are seen too.
	await context.route(/wikimedia\.org/, (route) => route.abort());
	await context.route(/youtube\.com|ytimg\.com/, (route) => {
		youTubeRequests.push(route.request().url());
		return route.fulfill({ contentType: 'text/javascript', body: STAND_IN });
	});
	await page.addInitScript(() => {
		window.fake = {
			mode: 'play',
			videoId: '',
			playing: false,
			time: 0,
			volume: -1,
			muted: false,
			created: 0,
			readyDelay: 20,
			unblock: () => {}
		};
	});
	await page.goto('/');
	await page.getByRole('button', { name: 'Download' }).click();
	await expect(page.getByLabel('Search songs, artists or lyrics')).toBeVisible({ timeout: 60_000 });
});

const fake = (page: Page) => page.evaluate(() => ({ ...window.fake, unblock: null }));
const controls = (page: Page) => page.locator('[data-player-controls]');
const video = (page: Page) => page.locator('[data-player-video]');
const dialog = (page: Page) => page.getByRole('alertdialog');

async function search(page: Page, song: Song) {
	await page.getByLabel('Search songs, artists or lyrics').fill(song.track_name_si);
	await expect(card(page, song)).toBeVisible();
}
const card = (page: Page, song: Song) =>
	page.getByRole('heading', { name: song.track_name_si, exact: true }).first();
const cardButton = (page: Page, action: 'Play' | 'Pause', song: Song) =>
	page.getByRole('button', { name: `${action} ${song.track_name_si}`, exact: true });

async function playFromCard(page: Page, song: Song) {
	await search(page, song);
	await cardButton(page, 'Play', song).click();
	await expect(cardButton(page, 'Pause', song)).toBeVisible();
}

const bottom = (box: { y: number; height: number }) => box.y + box.height;

/** The video is a wide one, big enough, on screen, and covered by nothing but the controls. */
async function expectVideoShown(page: Page) {
	const box = (await video(page).boundingBox())!;
	expect(box.width).toBeGreaterThanOrEqual(200);
	expect(box.height).toBeGreaterThanOrEqual(200);
	expect(box.width / box.height).toBeCloseTo(16 / 9, 1);
	const { width, height } = page.viewportSize()!;
	if (width === 390) expect(box.width).toBe(width);
	expect(bottom(box)).toBeLessThanOrEqual(height + 1);
	expect(await controls(page).boundingBox()).toEqual(box);
	const shown = await video(page).evaluate((el) => {
		const { left, right, top, bottom } = el.getBoundingClientRect();
		const points = [
			[left + 2, top + 2],
			[right - 2, top + 2],
			[left + 2, bottom - 2],
			[right - 2, bottom - 2],
			[(left + right) / 2, (top + bottom) / 2]
		];
		return points.every(([x, y]) => {
			const top = document.elementFromPoint(x, y);
			return el.contains(top) || !!top?.closest('[data-player-controls]');
		});
	});
	expect(shown).toBe(true);
}

/** Whether a tap at this point reaches the video, rather than a control. */
const isVideoAt = (page: Page, { x, y }: { x: number; y: number }) =>
	page.evaluate(
		([x, y]) => !!document.elementFromPoint(x, y)?.closest('[data-player-video]'),
		[x, y]
	);

async function setSlider(slider: Locator, value: number) {
	await slider.evaluate((el: HTMLInputElement, value) => {
		el.value = String(value);
		el.dispatchEvent(new Event('input', { bubbles: true }));
		el.dispatchEvent(new Event('change', { bubbles: true }));
	}, value);
}

test('a card plays its song without opening the lyrics, and nothing goes to YouTube before', async ({
	page
}) => {
	await search(page, first);
	expect(youTubeRequests).toEqual([]);
	await expect(video(page)).toBeHidden();

	await cardButton(page, 'Play', first).click();
	await expect(cardButton(page, 'Pause', first)).toBeVisible();
	await expect(dialog(page)).toHaveCount(0);
	await expect.poll(async () => (await fake(page)).playing).toBe(true);
	expect((await fake(page)).videoId).toBe(recordings[songKey(first)]);
	expect(youTubeRequests).toHaveLength(1);
	await expectVideoShown(page);

	// The rest of the card still opens the lyrics, and the song plays on in the same video.
	await card(page, first).click();
	await expect(dialog(page)).toBeVisible();
	await expect(dialog(page).locator('[data-player-controls]')).toBeVisible();
	await expect(controls(page)).toHaveCount(1);
	const { playing, created } = await fake(page);
	expect({ playing, created }).toEqual({ playing: true, created: 1 });
});

test('the opened lyrics play the song and all controls work there', async ({ page }) => {
	await search(page, first);
	await card(page, first).click();
	const popup = dialog(page);
	await popup.getByRole('button', { name: 'Play', exact: true }).click();
	const bar = controls(page);
	const position = bar.getByLabel('Position');
	const time = bar.locator('[data-player-time]');
	await expect(bar.locator('[data-player-duration]')).toHaveText('3:20');

	// The position bar jumps, and the song goes on from there.
	await setSlider(position, 60);
	expect((await fake(page)).time).toBeGreaterThanOrEqual(60);
	await expect(time).toHaveText(/^1:0[1-3]$/);

	// Paused, the position stays; the 10-second buttons move it and stop at both ends.
	await bar.getByRole('button', { name: 'Pause' }).click();
	await expect.poll(async () => (await fake(page)).playing).toBe(false);
	await setSlider(position, 60);
	await bar.getByRole('button', { name: 'Forward 10 seconds' }).click();
	await expect(time).toHaveText('1:10');
	await bar.getByRole('button', { name: 'Back 10 seconds' }).click();
	await bar.getByRole('button', { name: 'Back 10 seconds' }).click();
	await expect(time).toHaveText('0:50');
	await setSlider(position, 5);
	await bar.getByRole('button', { name: 'Back 10 seconds' }).click();
	expect((await fake(page)).time).toBe(0);
	await setSlider(position, 195);
	await bar.getByRole('button', { name: 'Forward 10 seconds' }).click();
	expect((await fake(page)).time).toBe(LENGTH);

	// Play goes on from where it was paused.
	await setSlider(position, 100);
	await bar.getByRole('button', { name: 'Play', exact: true }).click();
	await expect.poll(async () => (await fake(page)).playing).toBe(true);
	expect((await fake(page)).time).toBeGreaterThanOrEqual(100);
	expect((await fake(page)).time).toBeLessThan(103);

	await setSlider(bar.getByLabel('Volume'), 30);
	expect(await fake(page)).toMatchObject({ volume: 30, muted: false });
	await bar.getByRole('button', { name: 'Mute' }).click();
	expect((await fake(page)).muted).toBe(true);
	await bar.getByRole('button', { name: 'Mute' }).click();
	expect(await fake(page)).toMatchObject({ volume: 30, muted: false });

	await expect(popup).toBeVisible();
	await expectVideoShown(page);

	await bar.getByRole('button', { name: 'Close player' }).click();
	await expect(bar).toHaveCount(0);
	await expect(video(page)).toBeHidden();
	await expect(page.locator('iframe')).toHaveCount(0);
	expect((await fake(page)).playing).toBe(false);
	await expect(popup).toBeVisible();
});

test('the controls work with the keyboard while the lyrics are open', async ({ page }) => {
	await search(page, first);
	await card(page, first).click();
	const play = dialog(page).getByRole('button', { name: 'Play', exact: true });
	await play.focus();
	await page.keyboard.press('Enter');
	const bar = controls(page);
	const position = bar.getByLabel('Position');
	const back = bar.getByRole('button', { name: 'Back 10 seconds' });
	await expect(position).toBeEnabled();

	// Tab reaches the controls from the lyrics.
	for (let i = 0; i < 30; i++) {
		if (await back.evaluate((el) => el === document.activeElement)) break;
		await page.keyboard.press('Tab');
	}
	await expect(back).toBeFocused();
	await page.keyboard.press('Tab');
	await page.keyboard.press('Tab');
	await page.keyboard.press('Tab');
	await expect(position).toBeFocused();
	const before = (await fake(page)).time;
	for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
	expect((await fake(page)).time).toBeGreaterThanOrEqual(before + 4);

	await page.keyboard.press('Shift+Tab');
	await page.keyboard.press('Shift+Tab');
	await page.keyboard.press('Space');
	await expect.poll(async () => (await fake(page)).playing).toBe(false);
	await expect(dialog(page)).toBeVisible();
});

test('the player hides no lyrics and no list', async ({ page }) => {
	await playFromCard(page, first);
	const list = page.locator('[data-scroll-area-viewport]');
	expect(bottom((await list.boundingBox())!)).toBeLessThanOrEqual(
		(await controls(page).boundingBox())!.y + 1
	);

	await card(page, first).click();
	const popup = dialog(page);
	await expect(popup.locator('[data-player-controls]')).toBeVisible();
	const lyrics = popup.locator('[data-scroll-area-viewport]');
	await lyrics.evaluate((el) => (el.scrollTop = el.scrollHeight));
	await expect
		.poll(async () => {
			const line = (await lyrics.locator('p').last().boundingBox())!;
			return bottom(line) <= (await controls(page).boundingBox())!.y;
		})
		.toBe(true);
	await expectVideoShown(page);

	// A tap on the video is meant for YouTube, not for closing the lyrics.
	await page.waitForTimeout(200); // Outside taps are ignored just after the lyrics open.
	const { x, y, height } = (await video(page).boundingBox())!;
	const gap = { x: x + 20, y: y + height / 2 };
	expect(await isVideoAt(page, gap)).toBe(true);
	await page.mouse.click(gap.x, gap.y);
	await expect(popup).toBeVisible();

	// The sheet over the lyrics stays above the player too.
	await popup.getByRole('button', { name: 'Add to playlist' }).click();
	const sheet = page.getByRole('dialog', { name: 'Add to playlist' });
	expect(bottom((await sheet.boundingBox())!)).toBeLessThanOrEqual(
		(await controls(page).boundingBox())!.y + 1
	);
});

test('the controls stay on the video while the lyrics open and close', async ({ page }) => {
	await playFromCard(page, first);
	// Looks at every frame: the controls must lie on the video, and nothing around them may fade.
	await page.evaluate(() => {
		const seen = { frames: 0, off: 0 };
		Object.assign(window, { seen });
		const look = () => {
			const video = document.querySelector('[data-player-video]')!.getBoundingClientRect();
			const shown = [...document.querySelectorAll('[data-player-controls]')].some((el) => {
				const box = el.getBoundingClientRect();
				if (Math.abs(box.top - video.top) > 0.1 || Math.abs(box.width - video.width) > 0.1)
					return false;
				for (let node: Element | null = el; node; node = node.parentElement)
					if (getComputedStyle(node).opacity !== '1') return false;
				return true;
			});
			seen.frames++;
			if (!shown) seen.off++;
			requestAnimationFrame(look);
		};
		requestAnimationFrame(look);
	});
	const seen = () =>
		page.evaluate(() => (window as unknown as { seen: { frames: number; off: number } }).seen);

	await card(page, first).click();
	await expect(dialog(page).locator('[data-player-controls]')).toBeVisible();
	await page.waitForTimeout(400); // Longer than the popup's animation.
	expect((await seen()).frames).toBeGreaterThan(5);
	expect((await seen()).off).toBe(0);

	await dialog(page).getByRole('button', { name: 'Close', exact: true }).click();
	await expect(dialog(page)).toHaveCount(0);
	await page.waitForTimeout(400);
	expect((await seen()).off).toBe(0);
});

test('the controls stay on the video when nothing is touched', async ({ page }) => {
	await playFromCard(page, first);
	await card(page, first).click();
	await expect(dialog(page).locator('[data-player-controls]')).toBeVisible();
	await page.waitForTimeout(10_000);
	const bar = controls(page);
	const buttons = ['Close player', 'Back 10 seconds', 'Pause', 'Forward 10 seconds', 'Mute'];
	const all = [
		...buttons.map((name) => bar.getByRole('button', { name })),
		bar.getByLabel('Position'),
		bar.getByLabel('Volume'),
		bar.locator('[data-player-time]'),
		bar.locator('[data-player-duration]')
	];
	for (const control of all) {
		await expect(control).toBeInViewport({ ratio: 1 });
		// Nor faded out, on it or on anything around it.
		const opacity = await control.evaluate((el) => {
			let lowest = 1;
			for (let node: Element | null = el; node; node = node.parentElement)
				lowest = Math.min(lowest, Number(getComputedStyle(node).opacity));
			return lowest;
		});
		expect(opacity).toBe(1);
	}
	await expectVideoShown(page);
});

test('a second song replaces the first, and the song plays on through the app', async ({
	page
}) => {
	await playFromCard(page, first);
	await playFromCard(page, second);
	expect(await fake(page)).toMatchObject({
		videoId: recordings[songKey(second)],
		playing: true,
		created: 1
	});
	await search(page, first);
	await expect(cardButton(page, 'Play', first)).toBeVisible();

	await page.getByRole('link', { name: 'Artists', exact: true }).click();
	await expect(page.getByLabel('Filter artists')).toBeVisible();
	await page.getByRole('link', { name: 'Playlists', exact: true }).click();
	expect(await fake(page)).toMatchObject({ playing: true, created: 1 });
	await expect(controls(page)).toContainText(second.track_name_si);
});

test('a song without a recording links to a YouTube search', async ({ page }) => {
	await search(page, unmatched);
	const link = page.getByRole('link', { name: `Find on YouTube: ${unmatched.track_name_si}` });
	const url = new URL((await link.getAttribute('href'))!);
	expect(url.origin + url.pathname).toBe('https://www.youtube.com/results');
	const words = url.searchParams.get('search_query')!;
	for (const text of [unmatched.track_name_si, ...unmatched.artists!.map((a) => a.name_si)])
		expect(words).toContain(text);
	await expect(link).toHaveAttribute('target', '_blank');

	await card(page, unmatched).click();
	await expect(dialog(page).getByRole('link', { name: 'Find on YouTube' })).toHaveAttribute(
		'href',
		url.href
	);
	expect(youTubeRequests).toEqual([]);
});

test('a video that fails says so and offers the YouTube search', async ({ page }) => {
	await page.evaluate(() => (window.fake.mode = 'error'));
	await search(page, first);
	await cardButton(page, 'Play', first).click();
	await expect(controls(page)).toContainText('This video cannot be played.');
	await expect(controls(page).getByRole('link', { name: 'Find on YouTube' })).toBeVisible();
	await expect(
		page.getByRole('link', { name: `Find on YouTube: ${first.track_name_si}` })
	).toBeVisible();

	// Another song still plays.
	await page.evaluate(() => (window.fake.mode = 'play'));
	await playFromCard(page, second);
	await expect(controls(page)).not.toContainText('cannot be played');
});

test('a song paused while the video loads stays silent until play', async ({ page }) => {
	const errors: Error[] = [];
	page.on('pageerror', (error) => errors.push(error));
	await page.evaluate(() => (window.fake.readyDelay = 2_000));
	await playFromCard(page, first);
	await cardButton(page, 'Pause', first).click();
	await controls(page).getByRole('button', { name: 'Mute' }).click();
	await expect(controls(page).getByLabel('Position')).toBeEnabled({ timeout: 15_000 });
	expect(await fake(page)).toMatchObject({ playing: false, muted: true });

	await cardButton(page, 'Play', first).click();
	await expect.poll(async () => (await fake(page)).playing).toBe(true);
	expect(errors).toEqual([]);
});

test('when the browser blocks the sound, the player says to tap the video', async ({ page }) => {
	await page.evaluate(() => (window.fake.mode = 'blocked'));
	await search(page, first);
	await cardButton(page, 'Play', first).click();
	await expect(controls(page)).toContainText('Tap the video');
	// The play button lies on the middle of the video, and must not catch that tap.
	const { x, y, width, height } = (await video(page).boundingBox())!;
	expect(await isVideoAt(page, { x: x + width / 2, y: y + height / 2 })).toBe(true);
	await page.evaluate(() => window.fake.unblock());
	await expect(controls(page)).not.toContainText('Tap the video');
	await expect(cardButton(page, 'Pause', first)).toBeVisible();
});

test('offline, playing says it needs the internet and the lyrics still open', async ({
	page,
	context
}) => {
	await search(page, first);
	await context.setOffline(true);
	await cardButton(page, 'Play', first).click();
	await expect(controls(page)).toContainText('Playing needs the internet');
	await card(page, first).click();
	await expect(dialog(page).getByText(first.lyrics.flat()[0]).first()).toBeVisible();
	expect(youTubeRequests).toEqual([]);

	await context.setOffline(false);
	await controls(page).getByRole('button', { name: 'Play', exact: true }).click();
	await expect.poll(async () => (await fake(page)).playing).toBe(true);
});
