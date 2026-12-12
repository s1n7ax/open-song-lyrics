<script lang="ts">
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import SongCard from '$lib/components/ui/song-card/song-card.svelte';
	import type { Song } from '../../../../state/songs.svelte';
	import SongPopup from '../song-popup/song-popup.svelte';
	import { LyricsRequestDialog } from '$lib/components/ui/lyrics-request';
	import { SongSearcher, type SearchOutcome } from '$lib/search/song-searcher';
	import { X } from '@lucide/svelte';
	import { searchText } from '../../../../state/search-text.svelte';

	/** Songs shown for an empty search. */
	const EMPTY_SEARCH_SONGS = 10;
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

	let timeoutId: number;
</script>

{#snippet songLink(song: Song, matchedLine?: string)}
	<a href="/#" role="button" onclick={(ev) => openSong(ev, song)}>
		<SongCard {song} {matchedLine}></SongCard>
	</a>
{/snippet}

<div class="card card-border bg-base-100 grid h-full min-w-96 grid-rows-[auto_1fr] gap-2 p-5">
	<div class="grid grid-cols-[1fr_auto] gap-2">
		<input
			bind:value={searchText.value}
			bind:this={inputRef}
			class="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex h-10 w-full rounded-md border px-3 py-2 text-xl file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:text-2xl md:text-3xl"
			oninput={(ev) => {
				const value = ev.currentTarget.value.trim().toLowerCase();
				clearTimeout(timeoutId);
				timeoutId = setTimeout(() => {
					searchQuery = value;
				}, 700) as unknown as number;
			}}
			type="text"
			placeholder="Search"
		/>
		<button onclick={clearSearch} class="btn btn-outline btn-circle">
			<X class="h-5 w-5" />
		</button>
	</div>
	<ScrollArea>
		<div class="grid gap-1">
			{#if searchQuery === ''}
				{#each songs.slice(0, EMPTY_SEARCH_SONGS) as song}
					{@render songLink(song)}
				{/each}
			{:else if outcome}
				{#if titleResults.length > 0}
					<h2 class="text-muted-foreground mt-1 text-sm font-semibold">Title results</h2>
					{#each titleResults.slice(0, titleLimit) as song}
						{@render songLink(song)}
					{/each}
					{#if titleResults.length > titleLimit}
						<button class="btn btn-outline btn-sm" onclick={() => (titleLimit += PAGE_SIZE)}>
							Show more
						</button>
					{/if}
				{/if}

				{#if lyricsResults.length > 0}
					<h2 class="text-muted-foreground mt-3 text-sm font-semibold">Lyrics results</h2>
					{#each lyricsResults.slice(0, lyricsLimit) as { song, line }}
						{@render songLink(song, line)}
					{/each}
					{#if lyricsResults.length > lyricsLimit}
						<button class="btn btn-outline btn-sm" onclick={() => (lyricsLimit += PAGE_SIZE)}>
							Show more
						</button>
					{/if}
				{:else if outcome.lyricsPending}
					<p class="text-muted-foreground mt-3 text-sm">Searching lyrics…</p>
				{/if}

				{#if titleResults.length === 0 && lyricsResults.length === 0 && !outcome.lyricsPending}
					<p class="text-muted-foreground mt-1 text-sm">No songs found</p>
				{/if}
			{/if}
			<button class="btn btn-link justify-self-center" onclick={() => (isRequestOpened = true)}>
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
