<script lang="ts">
	import type { Song } from '../../../../state/songs.svelte';
	import { Card } from '../card';

	/** `matchedLine`: the lyric line a lyrics result matched, shown instead of the first lines. */
	const { song, matchedLine }: { song: Song; matchedLine?: string } = $props();
	const topLines = $derived(
		matchedLine === undefined ? (song.lyrics[0]?.slice(0, 5) ?? []) : [matchedLine]
	);
</script>

<Card class="w-full p-2 hover:bg-slate-200">
	<div class="grid">
		<div class="grid grid-flow-col items-end justify-start gap-1">
			<h3 class="text-xl">
				{song.track_name_si}
			</h3>
			<h3 class="text-base">({song.artist_name_si})</h3>
		</div>
	</div>

	<div role="separator" class="bg-border h-px w-full shrink-0"></div>

	{#each topLines as line}
		<p class="text-sm">{line}</p>
	{/each}
</Card>
