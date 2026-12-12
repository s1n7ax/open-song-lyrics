<script lang="ts">
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import ArtistPicture from '$lib/components/ui/artist-picture/artist-picture.svelte';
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

<div class="card card-border bg-base-100 grid h-full min-w-96 grid-rows-[auto_auto_1fr] gap-2 p-5">
	<div class="flex items-center justify-between gap-2">
		<a href="/" class="link link-hover">← Search</a>
		<h2 class="text-2xl">Artists</h2>
	</div>
	<div class="grid grid-cols-[1fr_auto] gap-2">
		<input
			bind:value={query}
			bind:this={inputRef}
			class="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex h-10 w-full rounded-md border px-3 py-2 text-xl focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none sm:text-2xl"
			type="text"
			placeholder="Filter artists"
		/>
		<button onclick={clearFilter} class="btn btn-outline btn-circle" aria-label="Clear filter">
			<X class="h-5 w-5" />
		</button>
	</div>
	<ScrollArea>
		{#if filteredArtists.length === 0}
			<p class="p-2">No artists match</p>
		{:else}
			<ul class="grid gap-1">
				{#each filteredArtists as artist (artist.name_si)}
					<li>
						<a
							href={artistHash(artist.name_si)}
							class="card card-border flex flex-row items-center justify-between gap-2 p-2 hover:bg-slate-200"
						>
							<span class="flex items-center gap-3">
								<ArtistPicture {artist} />
								<span class="grid">
									<span class="text-xl">{artist.name_si}</span>
									<span class="text-sm opacity-70">{artist.name_en}</span>
								</span>
							</span>
							<span class="badge badge-outline">{artist.songs.length}</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</ScrollArea>
</div>
