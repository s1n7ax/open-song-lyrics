import type { SearchableSong } from '$lib/utils/search';
// Inlined so the service worker's precache, which lists only the app's own
// chunks, covers it and search works offline right after an app update.
import SearchWorker from './search.worker?worker&inline';
import type { LyricsResult, WorkerRequest, WorkerResponse } from './protocol';

export interface SearchOutcome {
	title: number[];
	lyrics: LyricsResult[];
	lyricsPending: boolean;
}

/**
 * Runs song search in a Web Worker so typing never waits for it. Only the
 * latest search is answered: results of an older one are dropped.
 */
export class SongSearcher {
	private worker: Worker;
	private lastId = 0;
	private lastQuery: string | null = null;

	/**
	 * @param onResults called with the results of the latest search, again
	 *   with its lyrics results once the lyrics are ready.
	 */
	constructor(
		songs: SearchableSong[],
		private onResults: (outcome: SearchOutcome) => void
	) {
		this.worker = new SearchWorker();
		this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => this.receive(event.data);
		const fields: SearchableSong[] = songs.map((s) => ({
			track_name_en: s.track_name_en,
			track_name_si: s.track_name_si,
			artist_name_en: s.artist_name_en,
			artist_name_si: s.artist_name_si,
			lyrics: s.lyrics
		}));
		this.send({ type: 'init', songs: fields });
	}

	search(query: string) {
		this.lastQuery = query;
		this.send({ type: 'search', id: ++this.lastId, query });
	}

	destroy() {
		this.worker.terminate();
	}

	private send(request: WorkerRequest) {
		this.worker.postMessage(request);
	}

	private receive(response: WorkerResponse) {
		if (response.type === 'lyrics-ready') {
			if (this.lastQuery !== null) this.search(this.lastQuery);
			return;
		}
		if (response.id !== this.lastId) return;
		const { title, lyrics, lyricsPending } = response;
		this.onResults({ title, lyrics, lyricsPending });
	}
}
