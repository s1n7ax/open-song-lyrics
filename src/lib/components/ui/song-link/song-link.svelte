<script lang="ts">
	import PlayButton from '$lib/components/ui/play-button/play-button.svelte';
	import SongCard from '$lib/components/ui/song-card/song-card.svelte';
	import type { Song } from '../../../../state/songs.svelte';

	/** A song card in a list: tapping it opens the lyrics, and its play button plays the song. */
	const {
		song,
		matchedLine,
		exceptArtist,
		onOpen
	}: { song: Song; matchedLine?: string; exceptArtist?: string; onOpen: () => void } = $props();
</script>

<div class="relative">
	<a
		href="/#"
		role="button"
		class="block"
		onclick={(ev) => {
			ev.preventDefault();
			onOpen();
		}}
	>
		<SongCard {song} {matchedLine} {exceptArtist} />
	</a>
	<!-- Beside the link, not in it: a link cannot hold another link or button. -->
	<PlayButton {song} compact class="absolute top-3 right-3" />
</div>
