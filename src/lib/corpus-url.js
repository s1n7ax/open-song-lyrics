/**
 * Where the app downloads the songs from: the corpus repo's `lyrics.json` (ADR 0001). The corpus
 * check reads the same address, so CI checks exactly the file users get (ADR 0004).
 */
export const CORPUS_URL =
	'https://raw.githubusercontent.com/s1n7ax/sinhala-songs-corpus/refs/heads/master/lyrics.json';
