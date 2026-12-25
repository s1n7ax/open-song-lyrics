<script lang="ts">
	export const prerender = true;
	import { onMount } from 'svelte';
	import '../fonts.css';
	import '../app.css';
	import { songState } from '../state/songs.svelte';
	import Spinner from '$lib/components/ui/spinner/spinner.svelte';
	import { SongDao } from '$lib/dao/song-dao';
	import { UPGRADE_BLOCKED_EVENT } from '$lib/db/db';
	import { Player } from '$lib/components/ui/player';
	import { playlistState } from '$lib/playlists/playlist-state.svelte';
	import { RefreshCcw, MoreVertical } from '@lucide/svelte';

	let { children } = $props();

	// The daisyUI dropdown stays open while it holds focus; drop focus once an entry is picked.
	const closeMenu = () => (document.activeElement as HTMLElement | null)?.blur();

	let upgradeBlocked = $state(false);

	onMount(async () => {
		window.addEventListener(UPGRADE_BLOCKED_EVENT, () => (upgradeBlocked = true), { once: true });
		const [songs] = await Promise.all([new SongDao().find(), playlistState.load()]);
		if (songs) {
			songState.songs = songs;
		}
		songState.isLoadingSongs = false;
	});
</script>

<div
	class="grid h-full w-full grid-cols-1 grid-rows-1 justify-items-center pb-[var(--player-height)]"
>
	<div
		class="grid w-full max-w-2xl grid-rows-[auto_minmax(0,1fr)] gap-4 overflow-hidden px-4 pt-3 sm:px-6 sm:pt-6"
	>
		<header class="border-ink flex items-center gap-3 border-b-2 pb-2">
			<a href="/" class="font-book text-ink flex-1 text-2xl leading-tight font-bold sm:text-3xl">
				Open සිංහල Lyrics
			</a>
			{#if !songState.isLoadingSongs && songState.songs}
				<div class="dropdown dropdown-end">
					<div tabindex="0" role="button" class="btn btn-ghost btn-circle btn-sm" aria-label="Menu">
						<MoreVertical class="h-5 w-5" />
					</div>
					<ul
						class="dropdown-content menu rounded-box border-hairline z-[1] mt-1 w-52 border bg-white p-1.5 shadow-[0_8px_24px_rgba(37,33,79,0.12)]"
					>
						<li>
							<a href="#download" class="flex items-center gap-2" onclick={closeMenu}>
								<RefreshCcw class="text-violet h-4 w-4" />
								Refresh Songs
							</a>
						</li>
					</ul>
				</div>
			{/if}
		</header>
		{#if songState.isLoadingSongs}
			<div class="grid h-full w-full place-content-center content-center items-center">
				<Spinner />
				{#if upgradeBlocked}
					<p class="text-muted mt-4 max-w-xs text-center text-sm" role="status">
						The app was updated. Close its other tabs or windows to finish loading.
					</p>
				{/if}
			</div>
		{:else}
			{@render children()}
		{/if}
	</div>
</div>

<Player />
