<script lang="ts">
	import SongList from '$lib/components/ui/song-list/song-list.svelte';
	import ArtistPicture from '$lib/components/ui/artist-picture/artist-picture.svelte';
	import { ARTISTS_HASH, type Artist } from '$lib/utils/artists';
	import { pictureFor } from '$lib/utils/artist-pictures';
	import { ChevronLeft } from '@lucide/svelte';

	const { artist }: { artist: Artist | undefined } = $props();
	const picture = $derived(artist && pictureFor(artist.name_si));
	let pictureShown = $state(false);
</script>

<div class="grid h-full min-w-0 grid-rows-[auto_1fr] gap-3">
	<div class="grid gap-2">
		<a
			href={ARTISTS_HASH}
			class="text-violet flex items-center gap-0.5 justify-self-start text-sm hover:underline"
		>
			<ChevronLeft class="h-4 w-4" />Artists
		</a>
		{#if artist}
			<div class="flex items-center gap-4">
				<ArtistPicture {artist} size="large" bind:shown={pictureShown} />
				<div class="grid min-w-0 gap-0.5">
					<h2 class="font-book text-3xl leading-tight font-bold break-words">{artist.name_si}</h2>
					<p class="text-muted text-sm">
						{artist.name_en}, {artist.songs.length}
						{artist.songs.length === 1 ? 'song' : 'songs'}
					</p>
					{#if picture && pictureShown}
						<p class="text-muted text-xs">
							<a
								href={picture.source}
								target="_blank"
								rel="noopener noreferrer"
								class="hover:text-violet underline underline-offset-2"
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
			<SongList songs={artist.songs} exceptArtist={artist.name_si} />
		{/key}
	{:else}
		<p class="text-muted p-2">No artist with this name in the downloaded songs.</p>
	{/if}
</div>
