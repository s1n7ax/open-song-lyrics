<script lang="ts">
	import SongDownloader from '$lib/components/ui/song-downloader/song-downloader.svelte';
	import SongSearch from '$lib/components/ui/song-search/song-search.svelte';
	import ArtistList from '$lib/components/ui/artist-list/artist-list.svelte';
	import ArtistSongs from '$lib/components/ui/artist-songs/artist-songs.svelte';
	import { ChevronLeft } from '@lucide/svelte';
	import { songState } from '../state/songs.svelte';
	import { page } from '$app/stores';
	import { ARTISTS_HASH, groupArtists, hasArtistLists, parseArtistHash } from '$lib/utils/artists';

	let songs = $derived(songState.songs);
	let hash = $derived($page.url.hash);
	let artistName = $derived(parseArtistHash(hash));
	let isArtistPage = $derived(hash === ARTISTS_HASH || artistName !== null);
	let artists = $derived(songs && isArtistPage ? groupArtists(songs) : []);
</script>

<main class="overflow-hidden">
	{#if !songs || hash === '#download'}
		<SongDownloader />
	{:else if isArtistPage && !hasArtistLists(songs)}
		<div class="grid justify-items-start gap-3 rounded-xl border border-hairline bg-white p-5">
			<a href="/" class="flex items-center gap-0.5 text-sm text-violet hover:underline">
				<ChevronLeft class="h-4 w-4" />Search
			</a>
			<p>
				Your downloaded songs don't have the artist list yet. Refresh songs to browse by artist.
			</p>
			<a href="#download" class="btn btn-primary">Refresh Songs</a>
		</div>
	{:else if artistName !== null}
		<ArtistSongs artist={artists.find((a) => a.name_si === artistName)} />
	{:else if isArtistPage}
		<ArtistList {artists} />
	{:else}
		<SongSearch {songs} />
	{/if}
</main>
