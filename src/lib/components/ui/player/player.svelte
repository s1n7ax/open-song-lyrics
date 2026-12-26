<script lang="ts">
	import { playerState } from '../../../../state/player.svelte';
	import PlayerControls from './player-controls.svelte';

	/**
	 * The player at the bottom of the screen: the video with the controls on top. The video stays in
	 * this one place while screens and lyrics open and close: moving an iframe in the page reloads it.
	 */
	let video: HTMLElement;

	// Everything else on screen makes room (see `--player-height` in app.css).
	$effect(() => {
		document.documentElement.toggleAttribute('data-player', playerState.song !== null);
	});

	$effect(() => playerState.attach(video));
</script>

<!--
	Above the dialogs' backdrop (z-50) and below the opened lyrics (z-60), which bring the controls
	and leave this place see-through. Only the controls may cover the video, and it must not be
	hidden or smaller than 200 by 200 pixels (ADR 0009).
-->
<section
	aria-label="Player"
	data-player-band
	class="bg-ink fixed inset-x-0 bottom-0 z-55 mx-auto grid max-w-2xl grid-cols-1 *:[grid-area:1/1]"
	class:hidden={!playerState.song}
>
	<div bind:this={video} data-player-video class="player-frame overflow-hidden"></div>
	<!-- Darkens the video, so the controls can be read on any picture. -->
	<div
		class="player-frame pointer-events-none bg-linear-to-b from-black/70 via-black/35 to-black/80"
	></div>
	{#if !playerState.controlsInLyrics}<PlayerControls />{/if}
</section>
