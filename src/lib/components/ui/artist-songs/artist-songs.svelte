<script lang="ts">
	import SongList from '$lib/components/ui/song-list/song-list.svelte';
	import { ARTISTS_HASH, type Artist } from '$lib/utils/artists';
	import { ChevronLeft } from '@lucide/svelte';

	const { artist }: { artist: Artist | undefined } = $props();
</script>

<div class="grid h-full min-w-0 grid-rows-[auto_1fr] gap-3">
	<div class="grid gap-0.5">
		<a href={ARTISTS_HASH} class="flex items-center gap-0.5 text-sm text-violet hover:underline">
			<ChevronLeft class="h-4 w-4" />Artists
		</a>
		{#if artist}
			<h2 class="font-book text-3xl leading-tight font-bold break-words">{artist.name_si}</h2>
			<p class="text-sm text-muted">
				{artist.name_en}, {artist.songs.length}
				{artist.songs.length === 1 ? 'song' : 'songs'}
			</p>
		{/if}
	</div>
	{#if artist}
		{#key artist.name_si}
			<SongList songs={artist.songs} exceptArtist={artist.name_si} />
		{/key}
	{:else}
		<p class="p-2 text-muted">No artist with this name in the downloaded songs.</p>
	{/if}
</div>
