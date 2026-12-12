<script lang="ts">
	interface Props {
		song: Song;
		open: boolean;
		onClose: () => void;
	}

	import type { Song } from '../../../../state/songs.svelte';
	import { ScrollArea } from '../scroll-area';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import { Copy } from '@lucide/svelte';
	import ArtistPicture from '$lib/components/ui/artist-picture/artist-picture.svelte';
	import { artistHash } from '$lib/utils/artists';

	let { open, onClose, song }: Props = $props();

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
	<AlertDialog.Content class="grid h-svh grid-rows-[1fr_auto]">
		<AlertDialog.Header
			class="grid w-full grid-rows-[auto_1fr] justify-center gap-2 overflow-hidden"
		>
			<div class="grid justify-items-center gap-2">
				<h2 class="text-center text-4xl">{song.track_name_si}</h2>
				{#if song.artists?.length}
					<ul class="flex flex-wrap justify-center gap-x-4 gap-y-2">
						{#each song.artists as artist (artist.name_si)}
							<li>
								<a
									href={artistHash(artist.name_si)}
									class="link link-hover flex items-center gap-2"
									onclick={onClose}
								>
									<ArtistPicture {artist} />
									<span class="text-lg">{artist.name_si}</span>
								</a>
							</li>
						{/each}
					</ul>
				{:else if song.artist_name_si}
					<p class="text-center text-lg">{song.artist_name_si}</p>
				{/if}
			</div>
			<ScrollArea>
				<div class="m-6 grid gap-4 select-none">
					{#each song.lyrics as section}
						<div>
							{#each section as line}
								<p
									class="text-lg text-slate-700 transition-colors duration-1000 ease-out active:bg-yellow-300"
								>
									{line}
								</p>
							{/each}
						</div>
					{/each}
				</div>
			</ScrollArea>
		</AlertDialog.Header>

		<AlertDialog.Footer>
			<button onclick={copyLyrics} class="btn btn-outline" title="Copy lyrics">
				<Copy class="mr-2 h-4 w-4" />
				Copy
			</button>
			<AlertDialog.Cancel>Close</AlertDialog.Cancel>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
