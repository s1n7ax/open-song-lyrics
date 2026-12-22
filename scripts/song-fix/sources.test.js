import { describe, expect, it } from 'vitest';
import { parseLankaWebsites, parseSongBook, sinhalaLines, splitTitle } from './sources.js';

describe('splitTitle', () => {
	it('splits a page title into its Singlish and Sinhala parts', () => {
		expect(splitTitle('Tharuka Niva &#8211; තාරුකා නිවා')).toEqual({
			title_en: 'Tharuka Niva',
			title_si: 'තාරුකා නිවා'
		});
	});
});

describe('sinhalaLines', () => {
	it('keeps the Sinhala lines and marks section breaks, dropping chord lines', () => {
		expect(sinhalaLines('| Em | C |\nපළමු පේළිය\nG  D\nදෙවන පේළිය\n\nINTRO\nතුන්වන පේළිය')).toEqual(
			['පළමු පේළිය', 'දෙවන පේළිය', '', 'තුන්වන පේළිය']
		);
	});
});

describe('parseLankaWebsites', () => {
	it('reads the title and artist from the JSON-LD, and the lyrics from the lyrics block', () => {
		const html = `<script type="application/ld+json">{"@type":"MusicComposition","name":"Tharuka Niva \\u2013 තාරුකා නිවා","composer":{"@type":"Person","name":"Ajith Bandara"},"lyrics":{"text":"cut short..."}}</script>
<div class="lyrics-content text-lg" lang="si">තාරුකා නිවා දුර

කොහේ ගියාද


ජීවිතේ කියා</div>`;
		expect(parseLankaWebsites('u', html)).toEqual({
			url: 'u',
			site: 'lw',
			title_en: 'Tharuka Niva',
			title_si: 'තාරුකා නිවා',
			artists: ['Ajith Bandara'],
			lines: ['තාරුකා නිවා දුර', 'කොහේ ගියාද', '', 'ජීවිතේ කියා']
		});
	});
});

describe('parseSongBook', () => {
	it('reads a chord sheet’s title, artist and Sinhala lines', () => {
		const html = `<h1 class="entry-title">Landak Landak &#8211; ලඳක් ළඳක්</h1>
<pre style="font-weight:bold;"><span>CHORUS</span>
Fm   Eb
ලඳක් ළඳක් ගිය
</pre><h6 class="artist-name">මර්වින් පෙරේරා | Mervin Perera</h6>`;
		expect(parseSongBook('u', html)).toMatchObject({
			site: 'ssb',
			title_en: 'Landak Landak',
			title_si: 'ලඳක් ළඳක්',
			artists: ['මර්වින් පෙරේරා', 'Mervin Perera'],
			lines: ['ලඳක් ළඳක් ගිය']
		});
	});
});
