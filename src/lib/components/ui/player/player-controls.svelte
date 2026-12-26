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
		'pointer-events-auto grid shrink-0 place-items-center rounded-full transition-colors hover:bg-white/20 disabled:opacity-40';
	const slider = 'pointer-events-auto h-6 min-w-0 accent-[#a48cf5]';
</script>

<!-- Lies on the video; taps between the controls go through to it. -->
{#if playerState.song}
	<div
		class="player-frame pointer-events-none grid grid-cols-1 content-between px-3 pt-1.5 pb-1 text-white [&_:focus-visible]:outline-white"
		data-player-controls
	>
		<div>
			<div class="flex items-center gap-1">
				<p class="font-book min-w-0 flex-1 truncate text-lg leading-tight font-bold">
					{playerState.song.track_name_si}
				</p>
				<button
					type="button"
					class={cn(round, '-mr-1.5 h-9 w-9')}
					aria-label="Close player"
					onclick={() => playerState.close()}><X class="h-5 w-5" /></button
				>
			</div>
			{#if message}
				<div class="flex flex-wrap gap-x-3 text-sm leading-snug">
					<p role="status">{message}</p>
					{#if playerState.status === 'failed'}
						<a
							href={youTubeSearchUrl(playerState.song)}
							target="_blank"
							rel="noopener noreferrer"
							class="pointer-events-auto inline-flex items-center gap-1 font-medium underline"
							><ExternalLink class="h-4 w-4 shrink-0" />Find on YouTube</a
						>
					{/if}
				</div>
			{/if}
		</div>

		<div class="flex items-center justify-center gap-7">
			<button
				type="button"
				class={cn(round, 'h-11 w-11')}
				aria-label="Back 10 seconds"
				disabled={!canSeek}
				onclick={() => playerState.seek(playerState.time - JUMP)}
				><RotateCcw class="h-6 w-6" /></button
			>
			<!-- A blocked video starts only when the video itself is tapped, so a tap goes through. -->
			<button
				type="button"
				class={cn(
					round,
					'bg-violet hover:bg-violet/85 h-14 w-14',
					playerState.status === 'blocked' && 'pointer-events-none'
				)}
				aria-label={playerState.active ? 'Pause' : 'Play'}
				disabled={!playerState.canPlay(playerState.song)}
				onclick={() => playerState.song && playerState.toggle(playerState.song)}
			>
				{#if playerState.active}<Pause class="h-7 w-7 fill-current" />{:else}<Play
						class="h-7 w-7 fill-current"
					/>{/if}
			</button>
			<button
				type="button"
				class={cn(round, 'h-11 w-11')}
				aria-label="Forward 10 seconds"
				disabled={!canSeek}
				onclick={() => playerState.seek(playerState.time + JUMP)}
				><RotateCw class="h-6 w-6" /></button
			>
		</div>

		<div>
			<input
				type="range"
				class={cn(slider, 'block w-full')}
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
			<div class="flex items-center gap-1 text-xs">
				<p class="shrink-0 tabular-nums">
					<span data-player-time>{formatTime(playerState.time)}</span> /
					<span data-player-duration>{formatTime(playerState.duration)}</span>
				</p>
				<button
					type="button"
					class={cn(round, 'ml-1 h-8 w-8')}
					aria-label="Mute"
					aria-pressed={silent}
					onclick={() => playerState.toggleMute()}
				>
					{#if silent}<VolumeX class="h-5 w-5" />{:else}<Volume2 class="h-5 w-5" />{/if}
				</button>
				<input
					type="range"
					class={cn(slider, 'w-20')}
					min="0"
					max="100"
					value={playerState.muted ? 0 : playerState.volume}
					aria-label="Volume"
					oninput={(ev) => playerState.setVolume(numberIn(ev))}
				/>
				<p class="ml-auto shrink-0 text-[0.6875rem] *:pointer-events-auto">
					<a href={YOUTUBE_TERMS} target="_blank" rel="noopener noreferrer" class="hover:underline"
						>YouTube Terms</a
					>
					·
					<a href={GOOGLE_PRIVACY} target="_blank" rel="noopener noreferrer" class="hover:underline"
						>Privacy</a
					>
				</p>
			</div>
		</div>
	</div>
{/if}
