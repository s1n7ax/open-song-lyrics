import { describe, expect, it } from 'vitest';
import { MAX_FIELD_LENGTH, MAX_URL_LENGTH, requestLink } from './lyrics-request';

const params = (url: string) => new URL(url).searchParams;

describe('requestLink', () => {
	it('opens the lyrics-request issue form in the corpus repo, never the app repo', () => {
		const { url } = requestLink({ song: 'Sanda', artist: '', lyrics: '' });
		const parsed = new URL(url);

		expect(parsed.origin + parsed.pathname).toBe(
			'https://github.com/s1n7ax/sinhala-songs-corpus/issues/new'
		);
		expect(url).not.toContain('open-song-lyrics');
		expect(params(url).get('template')).toBe('lyrics-request.yml');
	});

	it('never sends the labels parameter, which GitHub refuses from non-collaborators', () => {
		const { url } = requestLink({ song: 'Sanda', artist: 'Amaradeva', lyrics: 'x' });
		expect(params(url).has('labels')).toBe(false);
	});

	it('fills the title and the Song, Artist and Lyrics boxes', () => {
		const { url, lyricsLeftOut } = requestLink({
			song: '  සඳ  ',
			artist: 'W. D. Amaradeva',
			lyrics: 'line one\nline two'
		});
		const p = params(url);

		expect(lyricsLeftOut).toBe(false);
		expect(p.get('title')).toBe('Lyrics request: සඳ — W. D. Amaradeva');
		expect(p.get('song')).toBe('සඳ');
		expect(p.get('artist')).toBe('W. D. Amaradeva');
		expect(p.get('lyrics')).toBe('line one\nline two');
	});

	it('leaves the artist out of the title when none is given', () => {
		const { url } = requestLink({ song: 'Sanda', artist: '   ', lyrics: '' });
		expect(params(url).get('title')).toBe('Lyrics request: Sanda');
		expect(params(url).get('artist')).toBe('');
	});

	it('keeps text with &, # and = intact', () => {
		const { url } = requestLink({ song: 'A & B #1 = ?', artist: '', lyrics: '' });
		expect(params(url).get('song')).toBe('A & B #1 = ?');
	});

	it('leaves long lyrics out of the link and says so', () => {
		const lyrics = 'ක'.repeat(1000);
		const { url, lyricsLeftOut } = requestLink({ song: 'Sanda', artist: 'X', lyrics });

		expect(lyricsLeftOut).toBe(true);
		expect(url.length).toBeLessThanOrEqual(MAX_URL_LENGTH);
		expect(params(url).get('lyrics')).toBe('');
		expect(params(url).get('song')).toBe('Sanda');
	});

	it('keeps lyrics that fit', () => {
		const lyrics = 'ක'.repeat(400);
		const { url, lyricsLeftOut } = requestLink({ song: 'Sanda', artist: '', lyrics });
		expect(lyricsLeftOut).toBe(false);
		expect(params(url).get('lyrics')).toBe(lyrics);
	});

	it('fits within the cap with the longest song name and artist the form allows', () => {
		const long = 'ක'.repeat(MAX_FIELD_LENGTH);
		const { url } = requestLink({ song: long, artist: long, lyrics: 'ක'.repeat(5000) });
		expect(url.length).toBeLessThanOrEqual(MAX_URL_LENGTH);
	});
});
