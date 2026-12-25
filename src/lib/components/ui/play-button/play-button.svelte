<script lang="ts">
	import { ExternalLink, Pause, Play } from '@lucide/svelte';
	import { youTubeSearchUrl } from '$lib/player/recordings';
	import { cn } from '$lib/utils';
	import { playerState } from '../../../../state/player.svelte';
	import type { Song } from '../../../../state/songs.svelte';

	/**
	 * Plays or pauses a song, or finds it on YouTube when it has no playable recording.
	 * `compact` is the round one on a song card, which has to name its song.
	 */
	const {
		song,
		compact = false,
		class: className
	}: { song: Song; compact?: boolean; class?: string } = $props();
	const playing = $derived(playerState.isCurrent(song) && playerState.active);
	const label = $derived(playing ? 'Pause' : 'Play');
</script>

{#if playerState.canPlay(song)}
	<button
		type="button"
		class={cn(
			compact
				? 'bg-violet/10 text-violet hover:bg-violet grid h-11 w-11 place-items-center rounded-full transition-colors hover:text-white'
				: 'btn btn-primary btn-sm',
			playing && compact && 'bg-violet text-white',
			className
		)}
		aria-label={compact ? `${label} ${song.track_name_si}` : undefined}
		onclick={() => playerState.toggle(song)}
	>
		{#if playing}<Pause class="h-5 w-5 fill-current" />{:else}<Play
				class="h-5 w-5 fill-current"
			/>{/if}
		{#if !compact}{label}{/if}
	</button>
{:else if playerState.recordings}
	<a
		href={youTubeSearchUrl(song)}
		target="_blank"
		rel="noopener noreferrer"
		class={cn(
			compact
				? 'text-muted hover:text-violet grid w-14 justify-items-center gap-0.5 text-center text-[0.6875rem] leading-tight'
				: 'text-violet flex items-center gap-1.5 text-sm font-medium hover:underline',
			className
		)}
		aria-label={compact ? `Find on YouTube: ${song.track_name_si}` : undefined}
	>
		<ExternalLink class="h-4 w-4" />Find on YouTube
	</a>
{/if}
