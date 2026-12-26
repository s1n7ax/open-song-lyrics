import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { savedKey } from '../../src/lib/playlists/playlists';
import { matchKey, toRecordings } from './recordings.js';

/** @param {string} path */
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
/** @type {import('./recordings.js').Match[]} */
const matches = read('scripts/recordings/lists/matches.json');

describe('the matches', () => {
	it('are what the app ships', () => {
		// Run `pnpm songs:recordings` after changing the matches.
		expect(read('src/lib/data/recordings.json')).toEqual(toRecordings(matches));
	});

	it('name songs as the app does, each once', () => {
		for (const match of matches) expect(matchKey(match)).toBe(savedKey({ ...match, title_en: '' }));
		expect(new Set(matches.map(matchKey)).size).toBe(matches.length);
	});

	it('say what each video is, and never use karaoke', () => {
		for (const { video, video_title, channel } of matches) {
			if (video === null) continue;
			expect(video_title, video).toBeTruthy();
			expect(channel, video).toBeTruthy();
			expect(video_title, video).not.toMatch(/karaoke|without voice/i);
		}
	});
});
