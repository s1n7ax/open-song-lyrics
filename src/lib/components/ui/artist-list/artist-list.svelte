<script lang="ts">
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import { artistHash, filterArtists, type Artist } from '$lib/utils/artists';
	import { X } from '@lucide/svelte';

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
	<div class="flex items-center justify-between gap-2">
		<h2 class="text-2xl font-bold">Artists</h2>
		<a href="/" class="text-sm text-orange-700">← Search</a>
	</div>
	<label
		class="flex items-center gap-2 rounded-2xl border border-orange-100 bg-white px-4 py-2 shadow-sm focus-within:ring-2 focus-within:ring-orange-300"
	>
		<input
			bind:value={query}
			bind:this={inputRef}
			class="h-9 w-full min-w-0 bg-transparent text-lg outline-none placeholder:text-stone-400"
			type="text"
			placeholder="Filter artists"
		/>
		<button onclick={clearFilter} class="btn btn-ghost btn-circle btn-sm" aria-label="Clear filter">
			<X class="h-4 w-4" />
		</button>
	</label>
	<ScrollArea>
		{#if filteredArtists.length === 0}
			<p class="p-2">No artists match</p>
		{:else}
			<ul class="grid grid-cols-1 gap-2 pb-6">
				{#each filteredArtists as artist (artist.name_si)}
					<li>
						<a
							href={artistHash(artist.name_si)}
							class="flex items-center justify-between gap-3 rounded-2xl border border-orange-100 bg-white p-3 shadow-sm transition hover:shadow-md"
						>
							<span class="grid min-w-0">
								<span class="text-lg font-semibold break-words">{artist.name_si}</span>
								<span class="text-xs text-stone-500">{artist.name_en}</span>
							</span>
							<span
								class="shrink-0 rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-orange-800 ring-1 ring-orange-200"
								>{artist.songs.length}</span
							>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</ScrollArea>
</div>
