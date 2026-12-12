<script lang="ts">
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import { artistHash, filterArtists, type Artist } from '$lib/utils/artists';
	import { ChevronLeft, X } from '@lucide/svelte';

	const { artists }: { artists: Artist[] } = $props();
	let query = $state<string>('');
	let inputRef: HTMLInputElement;

	const clearFilter = () => {
		query = '';
		inputRef?.focus();
	};

	let filteredArtists = $derived(filterArtists(artists, query));
</script>

<div class="grid h-full min-w-0 grid-rows-[auto_auto_1fr] gap-3">
	<div class="grid gap-1">
		<a href="/" class="flex items-center gap-0.5 text-sm text-violet hover:underline">
			<ChevronLeft class="h-4 w-4" />Search
		</a>
		<h2 class="font-book text-3xl leading-tight font-bold">Artists</h2>
	</div>
	<label
		class="flex items-center gap-2 rounded-xl border border-hairline bg-white px-3 focus-within:border-violet"
	>
		<input
			bind:value={query}
			bind:this={inputRef}
			class="h-11 w-full min-w-0 bg-transparent text-lg outline-none placeholder:text-muted"
			type="text"
			placeholder="Filter artists"
			aria-label="Filter artists"
		/>
		<button onclick={clearFilter} class="btn btn-ghost btn-circle btn-sm" aria-label="Clear filter">
			<X class="h-4 w-4" />
		</button>
	</label>
	<ScrollArea>
		{#if filteredArtists.length === 0}
			<p class="p-2 text-muted">No artists match</p>
		{:else}
			<ul class="grid grid-cols-1 border-t border-rule pb-6">
				{#each filteredArtists as artist (artist.name_si)}
					<li class="border-b border-rule">
						<a
							href={artistHash(artist.name_si)}
							class="flex items-baseline justify-between gap-4 px-1 py-2.5 hover:bg-white"
						>
							<span class="grid min-w-0">
								<span class="font-book text-xl leading-snug font-bold break-words">
									{artist.name_si}
								</span>
								<span class="truncate text-sm text-muted">{artist.name_en}</span>
							</span>
							<span class="shrink-0 text-sm text-muted tabular-nums">
								{artist.songs.length}
								{artist.songs.length === 1 ? 'song' : 'songs'}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</ScrollArea>
</div>
