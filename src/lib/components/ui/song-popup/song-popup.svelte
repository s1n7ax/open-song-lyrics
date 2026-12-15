<script lang="ts">
	interface Props {
		song: Song;
		open: boolean;
		onClose: () => void;
	}

	import type { Song } from '../../../../state/songs.svelte';
	import { ScrollArea } from '../scroll-area';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import { Heart, ListPlus, X } from '@lucide/svelte';
	import ArtistPicture from '$lib/components/ui/artist-picture/artist-picture.svelte';
	import PlaylistPicker from '$lib/components/ui/playlist-picker/playlist-picker.svelte';
	import { artistHash } from '$lib/utils/artists';
	import { FAVORITES_ID } from '$lib/playlists/playlists';
	import { playlistState } from '$lib/playlists/playlist-state.svelte';

	let { open, onClose, song }: Props = $props();
	let pickerOpen = $state(false);
	const isFavorite = $derived(playlistState.has(FAVORITES_ID, song));

	// A song opened next starts with the playlist sheet shut.
	$effect(() => {
		if (!open) pickerOpen = false;
	});

	const corner =
		'grid h-9 w-9 place-items-center rounded-full bg-white/90 transition-colors hover:bg-hairline';
</script>

<AlertDialog.Root bind:open onOpenChange={onClose} closeOnOutsideClick={true}>
	<AlertDialog.Content
		class="grid h-svh max-w-2xl grid-rows-1 gap-0 overflow-hidden border-0 p-0 sm:h-[92svh] sm:rounded-xl"
	>
		<!-- Saving sits by the ✕, so it stays in reach however far the lyrics are scrolled. -->
		<div class="absolute top-3 right-3 z-10 flex items-center gap-1">
			<button
				type="button"
				class="{corner} {isFavorite ? 'text-margin' : 'text-muted hover:text-ink'}"
				aria-label="Favorite"
				aria-pressed={isFavorite}
				title={isFavorite ? 'In Favorites: tap to remove' : 'Add to Favorites'}
				onclick={() => playlistState.toggle(FAVORITES_ID, song)}
			>
				<Heart class="h-5 w-5 {isFavorite ? 'fill-current' : ''}" />
			</button>
			<button
				type="button"
				class="{corner} text-muted hover:text-ink"
				aria-label="Add to playlist"
				aria-haspopup="dialog"
				title="Add to playlist"
				onclick={() => (pickerOpen = true)}
			>
				<ListPlus class="h-5 w-5" />
			</button>
			<AlertDialog.Cancel
				class="{corner} text-muted hover:text-ink m-0 border-0 p-0"
				aria-label="Close"><X class="h-5 w-5" /></AlertDialog.Cancel
			>
		</div>
		<ScrollArea class="notebook-margin">
			<header class="grid gap-1 pt-14 pr-4 pb-4 sm:pt-6 sm:pr-36">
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
		{#if pickerOpen}<PlaylistPicker {song} onClose={() => (pickerOpen = false)} />{/if}
	</AlertDialog.Content>
</AlertDialog.Root>
