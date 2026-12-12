<script lang="ts">
	import SongList from '$lib/components/ui/song-list/song-list.svelte';
	import { ARTISTS_HASH, type Artist } from '$lib/utils/artists';

	const { artist }: { artist: Artist | undefined } = $props();
</script>

<div class="grid h-full min-w-0 grid-rows-[auto_1fr] gap-3">
	<div
		class="grid gap-1 rounded-3xl bg-gradient-to-br from-orange-400 to-rose-500 p-5 text-white shadow-md"
	>
		<a href={ARTISTS_HASH} class="text-sm text-white/80 hover:text-white">← Artists</a>
		{#if artist}
			<h2 class="text-2xl leading-snug font-bold break-words">{artist.name_si}</h2>
			<p class="text-sm text-white/85">{artist.name_en} · {artist.songs.length} songs</p>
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
