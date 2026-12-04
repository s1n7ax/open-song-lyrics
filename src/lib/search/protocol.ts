import type { SearchableSong } from '$lib/utils/search';

export type WorkerRequest =
	| { type: 'init'; songs: SearchableSong[] }
	| { type: 'search'; id: number; query: string };

export interface LyricsResult {
	/** Index of the song in the list given to `init`. */
	index: number;
	/** The lyric line that matched. */
	line: string;
}

export type WorkerResponse =
	| {
			type: 'results';
			id: number;
			title: number[];
			lyrics: LyricsResult[];
			/** The lyrics keys are still being built; `lyrics` is empty for now. */
			lyricsPending: boolean;
	  }
	| { type: 'lyrics-ready' };

/** What one search answers. */
export type SearchOutcome = Omit<Extract<WorkerResponse, { type: 'results' }>, 'type' | 'id'>;
