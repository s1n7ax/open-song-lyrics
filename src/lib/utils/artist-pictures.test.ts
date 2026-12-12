import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import list from '$lib/data/artist-pictures.json';
import { initials, pictureFor } from './artist-pictures';
import { isCommonsFile } from './wikimedia';
import type { Song } from '../../state/songs.svelte';

describe('initials', () => {
	it('takes the first and last word of the English name', () => {
		expect(initials('Nanda Malani', 'නන්දා මාලනී')).toBe('NM');
		expect(initials('W. D. Amaradeva', 'ඩබ්ලිව්. ඩී. අමරදේව')).toBe('WA');
	});

	it('gives an act two initials', () => {
		expect(initials('Bathiya & Santhush', 'භාතිය සහ සන්තුෂ්')).toBe('BS');
	});

	it('gives one initial for a one-word name', () => {
		expect(initials('nero', 'නීරෝ')).toBe('N');
	});

	it('falls back to the Sinhala name when the English one has no letters', () => {
		expect(initials('', 'නීරෝ')).toBe('න');
		expect(initials('', '')).toBe('?');
	});
});

describe('pictureFor', () => {
	it('finds an artist by Sinhala name', () => {
		expect(pictureFor('නන්දා මාලනී')?.source).toMatch(
			/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/
		);
	});

	it('finds one picture for an act', () => {
		expect(pictureFor('භාතිය සහ සන්තුෂ්')).toBeDefined();
	});

	it('has none for an artist without a picture, or for an unrelated article', () => {
		expect(pictureFor('Unknown')).toBeUndefined();
		expect(pictureFor('ගැලැක්සීස්')).toBeUndefined(); // Galaxies → Galaxy
		expect(pictureFor('නීරෝ')).toBeUndefined(); // Nero → the Roman emperor
		expect(pictureFor('ඩීඑන්ඒ')).toBeUndefined(); // DNA → the molecule
	});
});

describe('isCommonsFile', () => {
	it('accepts Commons files and thumbnails over https', () => {
		expect(
			isCommonsFile(new URL('https://upload.wikimedia.org/wikipedia/commons/f/fb/A.jpg'))
		).toBe(true);
		expect(
			isCommonsFile(
				new URL('https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/A.jpg/120px-A.jpg')
			)
		).toBe(true);
	});

	it('rejects anything else', () => {
		expect(isCommonsFile(new URL('http://upload.wikimedia.org/wikipedia/commons/f/fb/A.jpg'))).toBe(
			false
		);
		expect(isCommonsFile(new URL('https://upload.wikimedia.org/wikipedia/en/f/fb/A.jpg'))).toBe(
			false
		);
		expect(isCommonsFile(new URL('https://example.org/wikipedia/commons/f/fb/A.jpg'))).toBe(false);
	});
});

describe('the picture list', () => {
	const songs: Song[] = JSON.parse(readFileSync('static/lyrics.json', 'utf8'));
	const artists = new Map(songs.flatMap((song) => song.artists ?? []).map((a) => [a.name_si, a]));

	it('names each artist once, as the songs name them', () => {
		expect(new Set(list.map((p) => p.name_si)).size).toBe(list.length);
		for (const picture of list) {
			expect(artists.get(picture.name_si), picture.name_si).toEqual({
				name_si: picture.name_si,
				name_en: picture.name_en
			});
		}
	});

	it('loads every picture from Commons and attributes it', () => {
		for (const picture of list) {
			expect(isCommonsFile(new URL(picture.small)), picture.small).toBe(true);
			expect(isCommonsFile(new URL(picture.large)), picture.large).toBe(true);
			expect(picture.source, picture.name_si).toMatch(
				/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/
			);
			expect(picture.author.trim(), picture.name_si).not.toBe('');
			expect(picture.licence.trim(), picture.name_si).not.toBe('');
			// A photo, not a signature or a drawing.
			expect(decodeURIComponent(picture.source), picture.source).toMatch(
				/\.(jpe?g|png|webp|tiff?)$/i
			);
			expect(picture.source, picture.source).not.toMatch(/signature|autograph|logo/i);
		}
	});
});
