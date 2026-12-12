<script lang="ts">
	import SongList from '$lib/components/ui/song-list/song-list.svelte';
	import ArtistPicture from '$lib/components/ui/artist-picture/artist-picture.svelte';
	import { ARTISTS_HASH, type Artist } from '$lib/utils/artists';
	import { pictureFor } from '$lib/utils/artist-pictures';

	const { artist }: { artist: Artist | undefined } = $props();
	const picture = $derived(artist && pictureFor(artist.name_si));
	let pictureShown = $state(false);
</script>

<div class="card card-border bg-base-100 grid h-full min-w-96 grid-rows-[auto_1fr] gap-2 p-5">
	<div class="grid gap-1">
		<a href={ARTISTS_HASH} class="link link-hover">← Artists</a>
		{#if artist}
			<div class="flex items-center gap-4">
				<ArtistPicture {artist} size="large" bind:shown={pictureShown} />
				<div class="grid gap-1">
					<h2 class="text-2xl">{artist.name_si}</h2>
					<p class="text-sm opacity-70">{artist.name_en} · {artist.songs.length} songs</p>
					{#if picture && pictureShown}
						<p class="text-xs opacity-70">
							<a href={picture.source} target="_blank" rel="noopener noreferrer" class="link"
								>Photo: {picture.author}, {picture.licence}, Wikimedia Commons</a
							>
						</p>
					{/if}
				</div>
			</div>
		{/if}
	</div>
	{#if artist}
		{#key artist.name_si}
			<SongList songs={artist.songs} />
		{/key}
	{:else}
		<p class="p-2">No artist with this name in the downloaded songs.</p>
	{/if}
</div>
