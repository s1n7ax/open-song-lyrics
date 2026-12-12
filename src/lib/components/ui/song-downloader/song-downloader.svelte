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

<div class="grid h-full w-full place-content-center place-items-start">
	<div
		class="card w-[min(24rem,calc(100vw-1.5rem))] rounded-3xl border border-orange-100 bg-white shadow-md"
	>
		<div class="card-body m-5 p-0">
			<h2 class="card-title">Download Songs</h2>
			<p>Click the button to download/update songs</p>
			<div class="card-actions mt-3 justify-center gap-4">
				<button
					class="btn btn-primary rounded-full px-6"
					disabled={isDownloading}
					onclick={downloadSongs}
				>
					{#if isDownloading}
						<span class="loading loading-dots loading-lg"></span>
					{/if}
					{isDownloading ? 'Downloading' : 'Download'}
				</button>

				<progress class="progress progress-primary h-3" value={downloadProgres.progress} max="100"
				></progress>
				<p>{downloadProgres.estimated !== '' ? 'Estimation: ' + downloadProgres.estimated : ''}</p>
			</div>
		</div>
	</div>
</div>
