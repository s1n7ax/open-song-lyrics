<script lang="ts">
	import { goto } from '$app/navigation';
	import { artistHash } from '$lib/utils/artists';
	import { cardArtists, lyricsPreview } from '$lib/utils/song-card';
	import type { Song } from '../../../../state/songs.svelte';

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
	class="grid grid-cols-1 gap-1 rounded-xl border border-hairline bg-white px-4 pt-3 pb-3.5 transition-colors hover:border-violet/50"
>
	<div class="min-w-0">
		<h3 class="font-book text-xl leading-snug font-bold break-words text-ink">
			{song.track_name_si}
		</h3>
		{#if song.track_name_en}
			<p class="truncate text-sm text-muted">{song.track_name_en}</p>
		{/if}
	</div>
	{#if artists.length}
		<p class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm">
			{#if exceptArtist}<span class="text-muted">with</span>{/if}
			{#each artists as artist}
				<button
					type="button"
					class="font-book text-base font-bold text-violet underline decoration-violet/30 underline-offset-4 hover:decoration-violet"
					onclick={(ev) => openArtist(ev, artist.name_si)}>{artist.name_si}</button
				>
			{/each}
		</p>
	{/if}
	{#if lines.length}
		<div class="mt-1.5 border-l-2 border-margin pl-3 font-book text-[1.0625rem] text-ink/80">
			{#each lines as line}
				<p class="truncate leading-[1.75]">{line}</p>
			{/each}
		</div>
	{/if}
</article>
