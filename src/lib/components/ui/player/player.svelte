<script lang="ts">
	import { playerState } from '../../../../state/player.svelte';
	import PlayerControls from './player-controls.svelte';

	/**
	 * The player's bar at the bottom of the screen. Its video stays in this one place while screens
	 * and lyrics open and close: moving an iframe in the page reloads it.
	 */
	let video: HTMLElement;

	// Everything else on screen makes room (see `--player-height` in app.css).
	$effect(() => {
		document.documentElement.toggleAttribute('data-player', playerState.song !== null);
	});

	$effect(() => playerState.attach(video));
</script>

{#if playerState.song && !playerState.controlsInLyrics}
	<section aria-label="Player" class="fixed inset-x-0 bottom-0 z-40 bg-white">
		<div class="mx-auto max-w-2xl"><PlayerControls /></div>
	</section>
{/if}

<!--
	Above the lyrics and every dialog (z-50): YouTube's rules forbid covering the video, hiding it,
	or making it smaller than 200 by 200 pixels (ADR 0009).
-->
<div
	class="pointer-events-none fixed inset-x-0 bottom-0 z-60 mx-auto max-w-2xl p-2.5"
	class:hidden={!playerState.song}
>
	<div
		bind:this={video}
		data-player-video
		class="bg-ink pointer-events-auto h-[200px] w-[200px] overflow-hidden sm:w-[320px]"
	></div>
</div>
