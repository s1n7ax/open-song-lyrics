<script lang="ts">
	import { goto } from '$app/navigation';
	import { artistHash } from '$lib/utils/artists';
	import type { Song } from '../../../../state/songs.svelte';
	import { Card } from '../card';
	import { Separator } from '../separator';

	const { song }: { song: Song } = $props();
	const topLines = $derived(song.lyrics[0].slice(0, 5));

	const openArtist = (ev: MouseEvent, nameSi: string) => {
		// The card sits inside the link that opens the lyrics; open the artist instead.
		ev.preventDefault();
		ev.stopPropagation();
		goto(artistHash(nameSi));
	};
</script>

<Card class="w-full p-2 hover:bg-slate-200">
	<div class="grid">
		<div class="grid grid-flow-col items-end justify-start gap-1">
			<h3 class="text-xl">
				{song.track_name_si}
			</h3>
			<h3 class="text-base">
				({#if song.artists?.length}{#each song.artists as artist, i}{#if i > 0},
						{/if}<button
							type="button"
							class="link link-hover"
							onclick={(ev) => openArtist(ev, artist.name_si)}>{artist.name_si}</button
						>{/each}{:else}{song.artist_name_si}{/if})
			</h3>
		</div>
	</div>

	<Separator />

	{#each topLines as line}
		<p class="text-sm">{line}</p>
	{/each}
</Card>
