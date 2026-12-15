<script lang="ts">
	interface Props {
		song: Song;
		open: boolean;
		onClose: () => void;
	}

	import type { Song } from '../../../../state/songs.svelte';
	import { ScrollArea } from '../scroll-area';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import { Copy, X, Heart, ListPlus } from '@lucide/svelte';
	import { playlistState, FAVORITES_ID } from '$lib/playlists/playlists.svelte';
	import PlaylistPicker from '$lib/components/ui/playlist-picker/playlist-picker.svelte';
	import ArtistPicture from '$lib/components/ui/artist-picture/artist-picture.svelte';
	import { artistHash } from '$lib/utils/artists';

	let { open, onClose, song }: Props = $props();
	let pickerOpen = $state(false);
	const isFavorite = $derived(playlistState.has(FAVORITES_ID, song));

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
		class="grid h-svh max-w-2xl grid-rows-[1fr_auto] gap-0 overflow-hidden border-0 p-0 sm:h-[92svh] sm:rounded-xl"
	>
		<AlertDialog.Cancel
			class="text-muted hover:bg-hairline hover:text-ink absolute top-3 right-3 z-10 m-0 h-9 w-9 rounded-full border-0 bg-white/90 p-0"
			aria-label="Close"><X class="h-5 w-5" /></AlertDialog.Cancel
		>
		<ScrollArea class="notebook-margin">
			<header class="grid gap-1 pt-6 pr-12 pb-4">
				<h2 class="font-book text-ink text-3xl leading-tight font-bold break-words sm:text-4xl">
					{song.track_name_si}
				</h2>
				{#if song.track_name_en}<p class="text-muted text-sm">{song.track_name_en}</p>{/if}
				{#if song.artists?.length}
					<ul class="mt-2 flex flex-wrap gap-x-4 gap-y-2">
						{#each song.artists as artist (artist.name_si)}
							<li>
								<a
									href={artistHash(artist.name_si)}
									class="font-book text-violet flex items-center gap-2 text-lg font-bold hover:underline"
									onclick={onClose}
								>
									<ArtistPicture {artist} size="medium" />
									{artist.name_si}
								</a>
							</li>
						{/each}
					</ul>
				{:else if song.artist_name_si}
					<p class="font-book mt-2 text-lg font-bold">{song.artist_name_si}</p>
				{/if}
			</header>
			<div class="notebook-rules font-book text-ink pr-4 pb-[var(--rule)] text-xl select-none">
				{#each song.lyrics as section}
					<div class="mt-[var(--rule)] first:mt-0">
						{#each section as line}
							<p class="transition-colors duration-1000 ease-out active:bg-[#fff2a8]">
								{line}
							</p>
						{/each}
					</div>
				{/each}
			</div>
		</ScrollArea>
		<footer class="border-hairline flex items-center gap-2 border-t bg-white px-4 py-3">
			<button
				onclick={() => playlistState.toggle(FAVORITES_ID, song)}
				class="btn {isFavorite ? 'btn-secondary' : 'btn-outline'}"
				aria-pressed={isFavorite}
				title={isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
			>
				<Heart class="h-4 w-4 {isFavorite ? 'fill-current' : ''}" />
				Favorite
			</button>
			<button onclick={() => (pickerOpen = true)} class="btn btn-outline" title="Add to playlist">
				<ListPlus class="h-4 w-4" />
				<span class="hidden sm:inline">Playlist</span>
			</button>
			<span class="flex-1"></span>
			<button onclick={copyLyrics} class="btn btn-ghost" title="Copy lyrics">
				<Copy class="h-4 w-4" />
			</button>
			<AlertDialog.Cancel class="btn btn-primary m-0">Close</AlertDialog.Cancel>
		</footer>
		{#if pickerOpen}<PlaylistPicker {song} onClose={() => (pickerOpen = false)} />{/if}
	</AlertDialog.Content>
</AlertDialog.Root>
