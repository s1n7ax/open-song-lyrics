<script lang="ts">
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import SongLink from '$lib/components/ui/song-link/song-link.svelte';
	import SongPopup from '$lib/components/ui/song-popup/song-popup.svelte';
	import type { Song } from '../../../../state/songs.svelte';

	/** `exceptArtist`: the artist whose page this is; their name is left off the cards. */
	const { songs, exceptArtist }: { songs: Song[]; exceptArtist?: string } = $props();
	let isDrawerOpened = $state<boolean>(false);
	let selectedSong = $state<Song | null>(null);

	const onClose = () => {
		isDrawerOpened = false;
	};
</script>

<ScrollArea>
	<div class="grid grid-cols-1 gap-3 pb-6">
		{#each songs as song}
			<SongLink
				{song}
				{exceptArtist}
				onOpen={() => {
					selectedSong = song;
					isDrawerOpened = true;
				}}
			/>
		{/each}
	</div>
</ScrollArea>

{#if selectedSong}
	<SongPopup song={selectedSong} open={isDrawerOpened} {onClose} />
{/if}
