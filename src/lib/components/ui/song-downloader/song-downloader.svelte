<script lang="ts">
	import axios from 'axios';
	import { songState } from '../../../../state/songs.svelte';
	import { goto } from '$app/navigation';
	import { SongDao } from '$lib/dao/song-dao';
	import { base } from '$app/paths';

	/** The songs live in this repo and ship with the app (ADR 0004). */
	const SONGS_URL = `${base}/lyrics.json`;

	let isDownloading = $state(false);
	let downloadProgres = $state({
		progress: 0,
		estimated: ''
	});

	const downloadSongs = async () => {
		const songDao = new SongDao();
		isDownloading = true;
		const res = await axios.request({
			method: 'GET',
			url: SONGS_URL,
			responseType: 'blob',
			onDownloadProgress: (ev) => {
				if (ev.progress) {
					downloadProgres.progress = Math.floor(ev.progress * 100);
				}

				if (ev.estimated) {
					downloadProgres.estimated = Math.floor(ev.estimated) + ' seconds';
				}
			}
		});

		const songsBlob = res.data;
		await songDao.save(songsBlob);
		songState.songs = JSON.parse(await songsBlob.text());
		// Refresh Songs returns to search; a first download stays on the page that was asked for.
		if (location.hash === '#download') {
			goto('/');
		}
	};
</script>

<div class="grid h-full w-full place-content-center">
	<div
		class="notebook-margin border-hairline grid w-[min(26rem,calc(100vw-2rem))] gap-3 rounded-xl border py-6 pr-6"
	>
		<h2 class="font-book text-3xl leading-tight font-bold">Download songs</h2>
		<p class="text-muted">
			Downloads every song to this device, so search and lyrics work offline.
		</p>
		<button
			class="btn btn-primary mt-2 justify-self-start"
			disabled={isDownloading}
			onclick={downloadSongs}
		>
			{#if isDownloading}
				<span class="loading loading-spinner loading-sm"></span>
			{/if}
			{isDownloading ? 'Downloading' : 'Download'}
		</button>
		<progress class="progress progress-primary h-2" value={downloadProgres.progress} max="100"
		></progress>
		<p class="text-muted text-sm">
			{downloadProgres.estimated !== '' ? 'Estimation: ' + downloadProgres.estimated : ''}
		</p>
	</div>
</div>
