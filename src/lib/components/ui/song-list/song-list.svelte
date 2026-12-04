<script lang="ts">
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import SongCard from '$lib/components/ui/song-card/song-card.svelte';
	import SongPopup from '$lib/components/ui/song-popup/song-popup.svelte';
	import type { Song } from '../../../../state/songs.svelte';

	const { songs }: { songs: Song[] } = $props();
	let isDrawerOpened = $state<boolean>(false);
	let selectedSong = $state<Song | null>(null);

	const onClose = () => {
		isDrawerOpened = false;
	};
</script>

<ScrollArea>
	<div class="grid gap-1">
		{#each songs as song}
			<a
				href="/#"
				role="button"
				onclick={(ev) => {
					ev.preventDefault();
					selectedSong = song;
					isDrawerOpened = true;
				}}
			>
				<SongCard {song}></SongCard>
			</a>
		{/each}
	</div>
</ScrollArea>

{#if selectedSong}
	<SongPopup song={selectedSong} open={isDrawerOpened} {onClose} />
{/if}
