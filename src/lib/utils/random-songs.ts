/** The song fields the random pick reads. `Song` satisfies it. */
export interface PickableSong {
	lyrics: string[][];
}

/** Whether a song has at least one lyric line that is not blank. */
export const hasLyrics = (song: PickableSong): boolean =>
	(song.lyrics ?? []).some((section) => section.some((line) => line.trim() !== ''));

/**
 * Picks up to `count` distinct songs at random, every song with lyrics equally likely, in random
 * order. Songs in `exclude` are left out, unless that leaves fewer than `count` songs to pick from.
 *
 * @param random returns a number in [0, 1), like `Math.random`.
 */
export const pickRandomSongs = <T extends PickableSong>(
	songs: readonly T[],
	count: number,
	exclude: ReadonlySet<T> = new Set(),
	random: () => number = Math.random
): T[] => {
	const withLyrics = songs.filter(hasLyrics);
	const fresh = withLyrics.filter((song) => !exclude.has(song));
	const pool = fresh.length >= count ? fresh : withLyrics;

	// Partial Fisher–Yates: the first `n` slots end up a uniform random draw without repeats.
	const n = Math.min(count, pool.length);
	for (let i = 0; i < n; i++) {
		const j = i + Math.floor(random() * (pool.length - i));
		[pool[i], pool[j]] = [pool[j], pool[i]];
	}
	return pool.slice(0, n);
};
