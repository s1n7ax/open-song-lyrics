<script lang="ts">
	import { goto } from '$app/navigation';
	import ArtistPicture from '$lib/components/ui/artist-picture/artist-picture.svelte';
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
		// The card sits inside the link that opens the lyrics; open the artist instead.
		ev.preventDefault();
		ev.stopPropagation();
		goto(artistHash(nameSi));
	};
</script>

<!-- Pictures sit beside the title only; the lyrics always span the card, whatever the artists. -->
<article
	class="border-hairline hover:border-violet/50 grid grid-cols-1 gap-1 rounded-xl border bg-white px-4 pt-3 pb-3.5 transition-colors"
>
	<!-- The space on the right is for the play button, which `SongLink` lays over the card. -->
	<div class="flex min-w-0 items-start gap-3 pr-16">
		{#if artists.length}
			<div class="flex shrink-0 pt-1">
				{#each artists as artist, i}
					<!-- The name below is the same link for the keyboard and screen readers. -->
					<button
						type="button"
						class="rounded-full {i > 0 ? '-ml-4' : ''}"
						tabindex="-1"
						aria-hidden="true"
						onclick={(ev) => openArtist(ev, artist.name_si)}
						><ArtistPicture {artist} size="card" /></button
					>
				{/each}
			</div>
		{/if}
		<div class="grid min-w-0 flex-1 grid-cols-1 gap-1">
			<div class="min-w-0">
				<h3 class="font-book text-ink text-xl leading-snug font-bold break-words">
					{song.track_name_si}
				</h3>
				{#if song.track_name_en}
					<p class="text-muted truncate text-sm leading-6">{song.track_name_en}</p>
				{/if}
			</div>
			{#if artists.length}
				<p class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm">
					{#if exceptArtist}<span class="text-muted">with</span>{/if}
					{#each artists as artist}
						<button
							type="button"
							class="font-book text-violet decoration-violet/30 hover:decoration-violet text-base font-bold underline underline-offset-4"
							onclick={(ev) => openArtist(ev, artist.name_si)}>{artist.name_si}</button
						>
					{/each}
				</p>
			{/if}
		</div>
	</div>
	{#if lines.length}
		<div class="border-margin font-book text-ink/80 mt-1.5 border-l-2 pl-3 text-[1.0625rem]">
			{#each lines as line}
				<p class="truncate leading-[1.75]">{line}</p>
			{/each}
		</div>
	{/if}
</article>
