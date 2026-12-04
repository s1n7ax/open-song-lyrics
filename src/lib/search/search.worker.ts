/// <reference lib="webworker" />
import {
	buildLyricsKey,
	buildTitleKeys,
	lyricLines,
	searchKeys,
	type SearchableSong,
	type TitleKeys
} from '$lib/utils/search';
import type { WorkerRequest, WorkerResponse } from './protocol';

/** Songs keyed per slice before the worker yields to pending searches. */
const LYRICS_SLICE = 200;

let songs: SearchableSong[] = [];
let titleKeys: TitleKeys[] = [];
let lyricsKeys: string[] | null = null;

const post = (message: WorkerResponse) => postMessage(message);

/** Builds the lyrics keys in slices so searches are answered meanwhile. */
const buildLyricsKeys = (forSongs: SearchableSong[]) => {
	const keys: string[] = [];
	const step = () => {
		// A newer `init` replaced the songs; drop this build.
		if (forSongs !== songs) return;
		const end = Math.min(keys.length + LYRICS_SLICE, forSongs.length);
		for (let i = keys.length; i < end; i++) keys.push(buildLyricsKey(forSongs[i]));
		if (keys.length < forSongs.length) {
			setTimeout(step, 0);
			return;
		}
		lyricsKeys = keys;
		post({ type: 'lyrics-ready' });
	};
	step();
};

onmessage = (event: MessageEvent<WorkerRequest>) => {
	const request = event.data;
	if (request.type === 'init') {
		songs = request.songs;
		titleKeys = songs.map(buildTitleKeys);
		lyricsKeys = null;
		setTimeout(() => buildLyricsKeys(request.songs), 0);
		return;
	}

	const { title, lyrics } = searchKeys(request.query, titleKeys, lyricsKeys);
	post({
		type: 'results',
		id: request.id,
		title,
		lyrics: lyrics.map(({ index, line }) => ({ index, line: lyricLines(songs[index])[line] })),
		lyricsPending: lyricsKeys === null
	});
};
