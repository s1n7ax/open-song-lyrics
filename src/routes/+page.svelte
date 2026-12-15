<script lang="ts">
	import SongDownloader from '$lib/components/ui/song-downloader/song-downloader.svelte';
	import SongSearch from '$lib/components/ui/song-search/song-search.svelte';
	import ArtistList from '$lib/components/ui/artist-list/artist-list.svelte';
	import ArtistSongs from '$lib/components/ui/artist-songs/artist-songs.svelte';
	import SearchSwitch from '$lib/components/ui/search-switch/search-switch.svelte';
	import PlaylistList from '$lib/components/ui/playlist-list/playlist-list.svelte';
	import PlaylistSongs from '$lib/components/ui/playlist-songs/playlist-songs.svelte';
	import { songState } from '../state/songs.svelte';
	import { page } from '$app/stores';
	import { ARTISTS_HASH, groupArtists, hasArtistLists, parseArtistHash } from '$lib/utils/artists';
	import { PLAYLISTS_HASH, parsePlaylistHash } from '$lib/playlists/playlists';

	let songs = $derived(songState.songs);
	let hash = $derived($page.url.hash);
	let artistName = $derived(parseArtistHash(hash));
	let isArtistPage = $derived(hash === ARTISTS_HASH || artistName !== null);
	let playlistId = $derived(parsePlaylistHash(hash));
	let isPlaylists = $derived(hash === PLAYLISTS_HASH || playlistId !== null);
	let artists = $derived(songs && isArtistPage ? groupArtists(songs) : []);
</script>

<main class="grid grid-rows-[auto_minmax(0,1fr)] gap-3 overflow-hidden">
	{#if !songs || hash === '#download'}
		<SongDownloader />
	{:else}
		<SearchSwitch current={isPlaylists ? 'playlists' : isArtistPage ? 'artists' : 'songs'} />
		{#if playlistId !== null}
			<PlaylistSongs id={playlistId} {songs} />
		{:else if isPlaylists}
			<PlaylistList />
		{:else if isArtistPage && !hasArtistLists(songs)}
			<div
				class="border-hairline grid justify-items-start gap-3 self-start rounded-xl border bg-white p-5"
			>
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
	{/if}
</main>
