<script lang="ts">
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import ArtistPicture from '$lib/components/ui/artist-picture/artist-picture.svelte';
	import { artistHash, filterArtists, type Artist } from '$lib/utils/artists';
	import { Search, X } from '@lucide/svelte';
	import { searchText } from '../../../../state/search-text.svelte';

	const { artists }: { artists: Artist[] } = $props();
	let inputRef: HTMLInputElement;

	const clearFilter = () => {
		searchText.value = '';
		inputRef?.focus();
	};

	let filteredArtists = $derived(filterArtists(artists, searchText.value));
</script>

<div class="grid h-full min-w-0 grid-rows-[auto_1fr] gap-3">
	<label
		class="border-hairline focus-within:border-violet flex items-center gap-2 rounded-xl border bg-white px-3"
	>
		<Search class="text-violet h-5 w-5 shrink-0" />
		<input
			bind:value={searchText.value}
			bind:this={inputRef}
			class="placeholder:text-muted h-12 w-full min-w-0 bg-transparent text-lg outline-none"
			type="text"
			placeholder="Filter artists"
			aria-label="Filter artists"
		/>
		{#if searchText.value}
			<button
				onclick={clearFilter}
				class="btn btn-ghost btn-circle btn-sm"
				aria-label="Clear filter"
			>
				<X class="h-4 w-4" />
			</button>
		{/if}
	</label>
	<ScrollArea>
		{#if filteredArtists.length === 0}
			<p class="text-muted p-2">No artists match</p>
		{:else}
			<ul class="border-rule grid grid-cols-1 border-t pb-6">
				{#each filteredArtists as artist (artist.name_si)}
					<li class="border-rule border-b">
						<a
							href={artistHash(artist.name_si)}
							class="flex items-center gap-3 px-1 py-2.5 hover:bg-white"
						>
							<ArtistPicture {artist} />
							<span class="grid min-w-0 flex-1">
								<span class="font-book text-xl leading-snug font-bold break-words">
									{artist.name_si}
								</span>
								<span class="text-muted truncate text-sm">{artist.name_en}</span>
							</span>
							<span class="text-muted shrink-0 text-sm tabular-nums">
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
