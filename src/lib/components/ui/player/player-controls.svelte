<script lang="ts">
	import {
		ExternalLink,
		Pause,
		Play,
		RotateCcw,
		RotateCw,
		Volume2,
		VolumeX,
		X
	} from '@lucide/svelte';
	import { formatTime, youTubeSearchUrl } from '$lib/player/recordings';
	import { GOOGLE_PRIVACY, YOUTUBE_TERMS } from '$lib/player/youtube';
	import { cn } from '$lib/utils';
	import { playerState, type PlayerStatus } from '../../../../state/player.svelte';

	/** Seconds the back and forward buttons jump. */
	const JUMP = 10;

	const MESSAGES: Partial<Record<PlayerStatus, string>> = {
		blocked: 'Tap the video to start the song.',
		failed: 'This video cannot be played.',
		offline: "You're offline. Playing needs the internet.",
		unreachable: 'YouTube could not be reached.'
	};

	const message = $derived(MESSAGES[playerState.status]);
	const canSeek = $derived(playerState.ready && playerState.duration > 0);
	const silent = $derived(playerState.muted || playerState.volume === 0);

	const numberIn = (ev: Event) => (ev.currentTarget as HTMLInputElement).valueAsNumber;
	const settle = (ev: Event) => playerState.seek(numberIn(ev));

	const round =
		'hover:bg-hairline grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-40';
</script>

<!-- The left padding is where the video lies: its width and the gaps around it. -->
{#if playerState.song}
	<div
		class="border-hairline grid h-[var(--player-height)] grid-cols-1 content-between border-t py-2 pr-2.5 pl-[220px] sm:pr-4 sm:pl-[344px]"
		data-player-controls
	>
		<div class="flex items-center gap-1">
			<p class="font-book min-w-0 flex-1 truncate text-lg leading-tight font-bold">
				{playerState.song.track_name_si}
			</p>
			<button
				type="button"
				class={cn(round, 'text-muted h-8 w-8')}
				aria-label="Close player"
				onclick={() => playerState.close()}><X class="h-5 w-5" /></button
			>
		</div>

		{#if message}
			<div class="text-sm leading-snug">
				<p role="status">{message}</p>
				{#if playerState.status === 'failed'}
					<a
						href={youTubeSearchUrl(playerState.song)}
						target="_blank"
						rel="noopener noreferrer"
						class="text-violet inline-flex items-center gap-1 font-medium hover:underline"
						><ExternalLink class="h-4 w-4 shrink-0" />Find on YouTube</a
					>
				{/if}
			</div>
		{:else}
			<div>
				<input
					type="range"
					class="accent-violet block h-6 w-full"
					min="0"
					max={Math.max(playerState.duration, 1)}
					step="1"
					value={playerState.time}
					disabled={!canSeek}
					aria-label="Position"
					aria-valuetext="{formatTime(playerState.time)} of {formatTime(playerState.duration)}"
					oninput={(ev) => playerState.seek(numberIn(ev), false)}
					onchange={settle}
					onpointerup={settle}
					onpointercancel={settle}
				/>
				<p class="text-muted flex justify-between text-xs tabular-nums">
					<span data-player-time>{formatTime(playerState.time)}</span>
					<span data-player-duration>{formatTime(playerState.duration)}</span>
				</p>
			</div>
		{/if}

		<div class="flex items-center justify-center gap-1 sm:gap-3">
			<button
				type="button"
				class={round}
				aria-label="Back 10 seconds"
				disabled={!canSeek}
				onclick={() => playerState.seek(playerState.time - JUMP)}
				><RotateCcw class="h-5 w-5" /></button
			>
			<button
				type="button"
				class={cn(round, 'bg-violet hover:bg-violet/85 text-white')}
				aria-label={playerState.active ? 'Pause' : 'Play'}
				disabled={!playerState.canPlay(playerState.song)}
				onclick={() => playerState.song && playerState.toggle(playerState.song)}
			>
				{#if playerState.active}<Pause class="h-5 w-5 fill-current" />{:else}<Play
						class="h-5 w-5 fill-current"
					/>{/if}
			</button>
			<button
				type="button"
				class={round}
				aria-label="Forward 10 seconds"
				disabled={!canSeek}
				onclick={() => playerState.seek(playerState.time + JUMP)}
				><RotateCw class="h-5 w-5" /></button
			>
		</div>

		<div class="flex items-center gap-1">
			<button
				type="button"
				class={cn(round, 'h-8 w-8')}
				aria-label="Mute"
				aria-pressed={silent}
				onclick={() => playerState.toggleMute()}
			>
				{#if silent}<VolumeX class="h-5 w-5" />{:else}<Volume2 class="h-5 w-5" />{/if}
			</button>
			<input
				type="range"
				class="accent-violet h-6 w-full min-w-0"
				min="0"
				max="100"
				value={playerState.muted ? 0 : playerState.volume}
				aria-label="Volume"
				oninput={(ev) => playerState.setVolume(numberIn(ev))}
			/>
		</div>

		<p class="text-muted truncate text-[0.6875rem] leading-tight">
			<a href={YOUTUBE_TERMS} target="_blank" rel="noopener noreferrer" class="hover:underline"
				>YouTube Terms</a
			>
			·
			<a href={GOOGLE_PRIVACY} target="_blank" rel="noopener noreferrer" class="hover:underline"
				>Privacy</a
			>
		</p>
	</div>
{/if}
