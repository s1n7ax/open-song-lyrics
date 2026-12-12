<script lang="ts">
	import SongList from '$lib/components/ui/song-list/song-list.svelte';
	import { ARTISTS_HASH, type Artist } from '$lib/utils/artists';

	const { artist }: { artist: Artist | undefined } = $props();
</script>

<div class="card card-border bg-base-100 grid h-full min-w-96 grid-rows-[auto_1fr] gap-2 p-5">
	<div class="grid gap-1">
		<a href={ARTISTS_HASH} class="link link-hover">← Artists</a>
		{#if artist}
			<h2 class="text-2xl">{artist.name_si}</h2>
			<p class="text-sm opacity-70">{artist.name_en} · {artist.songs.length} songs</p>
		{/if}
	</div>
	{#if artist}
		{#key artist.name_si}
			<SongList songs={artist.songs} exceptArtist={artist.name_si} />
		{/key}
	{:else}
		<p class="p-2">No artist with this name in the downloaded songs.</p>
	{/if}
</div>
