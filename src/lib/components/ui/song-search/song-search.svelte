<script lang="ts">
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import SongCard from '$lib/components/ui/song-card/song-card.svelte';
	import type { Song } from '../../../../state/songs.svelte';
	import SongPopup from '../song-popup/song-popup.svelte';
	import { LyricsRequestDialog } from '$lib/components/ui/lyrics-request';
	import { SongSearcher, type SearchOutcome } from '$lib/search/song-searcher';
	import { Search, Shuffle, X } from '@lucide/svelte';
	import { searchText } from '../../../../state/search-text.svelte';
	import { randomSongs } from '../../../../state/random-songs.svelte';

	/** Songs shown per section before "Show more". */
	const PAGE_SIZE = 50;

	const { songs }: { songs: Song[] } = $props();
	let searchQuery = $state<string>(searchText.value.trim().toLowerCase());
	let isDrawerOpened = $state<boolean>(false);
	let isRequestOpened = $state<boolean>(false);
	let selectedSong: Song = $state(songs[0]);
	let inputRef: HTMLInputElement;

	let outcome = $state<SearchOutcome | null>(null);
	let titleLimit = $state(PAGE_SIZE);
	let lyricsLimit = $state(PAGE_SIZE);

	let searcher: SongSearcher | null = null;

	$effect(() => {
		const instance = new SongSearcher(songs, (next) => {
			outcome = next;
		});
		searcher = instance;
		return () => {
			instance.destroy();
			searcher = null;
		};
	});

	$effect(() => {
		const query = searchQuery;
		titleLimit = PAGE_SIZE;
		lyricsLimit = PAGE_SIZE;
		outcome = null;
		if (query !== '') searcher?.search(query);
	});

	const onClose = () => {
		isDrawerOpened = false;
	};

	const clearSearch = () => {
		searchText.value = '';
		searchQuery = '';
		inputRef?.focus();
	};

	const openSong = (ev: MouseEvent, song: Song) => {
		ev.preventDefault();
		selectedSong = song;
		isDrawerOpened = true;
	};

	let titleResults = $derived(outcome ? outcome.title.map((i) => songs[i]) : []);
	let lyricsResults = $derived(
		outcome ? outcome.lyrics.map(({ index, line }) => ({ song: songs[index], line })) : []
	);

	let emptySearchSongs = $derived(randomSongs.of(songs));

	let timeoutId: number;
</script>

{#snippet songLink(song: Song, matchedLine?: string)}
	<a href="/#" role="button" onclick={(ev) => openSong(ev, song)}>
		<SongCard {song} {matchedLine}></SongCard>
	</a>
{/snippet}

<div class="grid h-full min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-3">
	<label
		class="border-hairline focus-within:border-violet flex items-center gap-2 rounded-xl border bg-white px-3"
	>
		<Search class="text-violet h-5 w-5 shrink-0" />
		<input
			bind:value={searchText.value}
			bind:this={inputRef}
			class="placeholder:text-muted h-12 w-full min-w-0 bg-transparent text-lg outline-none"
			oninput={(ev) => {
				const value = ev.currentTarget.value.trim().toLowerCase();
				clearTimeout(timeoutId);
				timeoutId = setTimeout(() => {
					searchQuery = value;
				}, 700) as unknown as number;
			}}
			type="text"
			placeholder="Search songs, artists or lyrics"
			aria-label="Search songs, artists or lyrics"
		/>
		{#if searchText.value}
			<button onclick={clearSearch} class="btn btn-ghost btn-circle btn-sm" aria-label="Clear">
				<X class="h-4 w-4" />
			</button>
		{/if}
	</label>
	<ScrollArea>
		<div class="grid grid-cols-1 gap-3 pb-6">
			{#if searchQuery === ''}
				{#if searchText.value.trim() === ''}
					<button
						class="btn btn-outline btn-sm btn-primary justify-self-end"
						onclick={() => randomSongs.shuffle()}
					>
						<Shuffle class="h-4 w-4" />
						Shuffle
					</button>
				{/if}
				{#each emptySearchSongs as song}
					{@render songLink(song)}
				{/each}
			{:else if outcome}
				{#if titleResults.length > 0}
					<h2 class="font-book mt-1 flex items-baseline justify-between px-1 text-lg font-bold">
						Title results
						<span class="text-muted font-sans text-sm font-normal">{titleResults.length}</span>
					</h2>
					{#each titleResults.slice(0, titleLimit) as song}
						{@render songLink(song)}
					{/each}
					{#if titleResults.length > titleLimit}
						<button
							class="btn btn-outline btn-sm btn-primary justify-self-start"
							onclick={() => (titleLimit += PAGE_SIZE)}
						>
							Show more
						</button>
					{/if}
				{/if}

				{#if lyricsResults.length > 0}
					<h2 class="font-book mt-4 flex items-baseline justify-between px-1 text-lg font-bold">
						Lyrics results
						<span class="text-muted font-sans text-sm font-normal">{lyricsResults.length}</span>
					</h2>
					{#each lyricsResults.slice(0, lyricsLimit) as { song, line }}
						{@render songLink(song, line)}
					{/each}
					{#if lyricsResults.length > lyricsLimit}
						<button
							class="btn btn-outline btn-sm btn-primary justify-self-start"
							onclick={() => (lyricsLimit += PAGE_SIZE)}
						>
							Show more
						</button>
					{/if}
				{:else if outcome.lyricsPending}
					<p class="text-muted mt-4 px-1 text-sm">Searching lyrics…</p>
				{/if}

				{#if titleResults.length === 0 && lyricsResults.length === 0 && !outcome.lyricsPending}
					<p class="text-muted mt-1 px-1">No songs found</p>
				{/if}
			{/if}
			<button
				class="btn btn-ghost btn-sm text-violet mt-2 justify-self-center"
				onclick={() => (isRequestOpened = true)}
			>
				Can't find your song? Request it
			</button>
		</div>
	</ScrollArea>

	<SongPopup song={selectedSong} open={isDrawerOpened} {onClose} />
	<LyricsRequestDialog
		open={isRequestOpened}
		searchText={searchText.value}
		onClose={() => (isRequestOpened = false)}
	/>
</div>
