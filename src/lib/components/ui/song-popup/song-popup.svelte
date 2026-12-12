<script lang="ts">
	interface Props {
		song: Song;
		open: boolean;
		onClose: () => void;
	}

	import type { Song } from '../../../../state/songs.svelte';
	import { ScrollArea } from '../scroll-area';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import { Copy, X } from '@lucide/svelte';
	import { cardArtists } from '$lib/utils/song-card';

	let { open, onClose, song }: Props = $props();
	const artists = $derived(cardArtists(song));

	const copyLyrics = async () => {
		const lyricsText = song.lyrics.map((section) => section.join('\n')).join('\n\n');
		try {
			await navigator.clipboard.writeText(lyricsText);
		} catch (err) {
			console.error('Failed to copy lyrics:', err);
		}
	};
</script>

<AlertDialog.Root bind:open onOpenChange={onClose} closeOnOutsideClick={true}>
	<AlertDialog.Content
		class="grid h-svh max-w-2xl grid-rows-[auto_1fr_auto] gap-0 overflow-hidden border-0 bg-[#fbf7f4] p-0 sm:h-[92svh] sm:rounded-3xl"
	>
		<header
			class="relative bg-gradient-to-br from-orange-400 to-rose-500 px-6 pt-6 pb-5 text-white"
		>
			<AlertDialog.Cancel
				class="absolute top-3 right-3 m-0 h-9 w-9 rounded-full border-0 bg-white/20 p-0 text-white hover:bg-white/30"
				aria-label="Close"><X class="h-5 w-5" /></AlertDialog.Cancel
			>
			<h2 class="pr-10 text-3xl leading-snug font-bold break-words">{song.track_name_si}</h2>
			{#if song.track_name_en}<p class="text-sm text-white/85">{song.track_name_en}</p>{/if}
			{#if artists.length}
				<p class="mt-2 text-sm font-medium">{artists.map((a) => a.name_si).join(' · ')}</p>
			{/if}
		</header>
		<ScrollArea>
			<div class="mx-auto grid max-w-xl gap-6 px-6 py-6 select-none">
				{#each song.lyrics as section}
					<div class="rounded-2xl bg-white p-4 shadow-sm">
						{#each section as line}
							<p
								class="text-lg leading-relaxed text-stone-700 transition-colors duration-1000 ease-out active:bg-yellow-200"
							>
								{line}
							</p>
						{/each}
					</div>
				{/each}
			</div>
		</ScrollArea>
		<footer class="flex justify-end gap-2 border-t border-orange-100 bg-white px-4 py-3">
			<button onclick={copyLyrics} class="btn rounded-full" title="Copy lyrics">
				<Copy class="mr-1 h-4 w-4" />
				Copy
			</button>
			<AlertDialog.Cancel class="btn btn-primary m-0 rounded-full">Close</AlertDialog.Cancel>
		</footer>
	</AlertDialog.Content>
</AlertDialog.Root>
