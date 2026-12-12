<script lang="ts">
	import { goto } from '$app/navigation';
	import { artistHash } from '$lib/utils/artists';
	import { cardArtists, lyricsPreview } from '$lib/utils/song-card';
	import type { Song } from '../../../../state/songs.svelte';
	import { Music } from '@lucide/svelte';

	/**
	 * `matchedLine`: the lyric line a lyrics result matched, shown instead of the preview.
	 * `exceptArtist`: the artist whose page lists the song; left out of the credit.
	 */
	const {
		song,
		matchedLine,
		exceptArtist
	}: { song: Song; matchedLine?: string; exceptArtist?: string } = $props();
	const lines = $derived(matchedLine === undefined ? lyricsPreview(song) : [matchedLine]);
	const artists = $derived(cardArtists(song, exceptArtist));

	const openArtist = (ev: MouseEvent, nameSi: string) => {
		ev.preventDefault();
		ev.stopPropagation();
		goto(artistHash(nameSi));
	};
</script>

<article
	class="group flex gap-3 rounded-2xl border border-orange-100 bg-white p-4 shadow-[0_1px_2px_rgba(120,60,20,0.06),0_4px_16px_rgba(120,60,20,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgba(120,60,20,0.08),0_10px_28px_rgba(120,60,20,0.12)]"
>
	<div
		class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-orange-400 to-rose-500 text-white shadow-sm"
	>
		<Music class="h-5 w-5" />
	</div>
	<div class="grid min-w-0 flex-1 grid-cols-1 gap-1">
		<div class="min-w-0">
			<h3 class="text-lg leading-snug font-semibold break-words text-stone-900">
				{song.track_name_si}
			</h3>
			{#if song.track_name_en}
				<p class="truncate text-xs tracking-wide text-stone-500">{song.track_name_en}</p>
			{/if}
		</div>
		{#if artists.length}
			<div class="flex flex-wrap gap-1.5">
				{#if exceptArtist}<span class="py-0.5 text-xs text-stone-500">with</span>{/if}
				{#each artists as artist}
					<button
						type="button"
						class="rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-800 ring-1 ring-orange-200 hover:bg-orange-100"
						onclick={(ev) => openArtist(ev, artist.name_si)}>{artist.name_si}</button
					>
				{/each}
			</div>
		{/if}
		{#if lines.length}
			<div class="mt-1 border-l-2 border-orange-200 pl-3 text-sm text-stone-600">
				{#each lines as line}
					<p class="truncate">{line}</p>
				{/each}
			</div>
		{/if}
	</div>
</article>
