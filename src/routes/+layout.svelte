<script lang="ts">
	export const prerender = true;
	import { onMount } from 'svelte';
	import '../fonts.css';
	import '../app.css';
	import { songState } from '../state/songs.svelte';
	import Spinner from '$lib/components/ui/spinner/spinner.svelte';
	import { SongDao } from '$lib/dao/song-dao';
	import { RefreshCcw, MoreVertical, Users, Music } from '@lucide/svelte';
	import { ARTISTS_HASH } from '$lib/utils/artists';

	let { children } = $props();

	// The daisyUI dropdown stays open while it holds focus; drop focus once an entry is picked.
	const closeMenu = () => (document.activeElement as HTMLElement | null)?.blur();

	onMount(async () => {
		const songDao = new SongDao();
		const songs = await songDao.find();
		if (songs) {
			songState.songs = songs;
		}
		songState.isLoadingSongs = false;
	});
</script>

<div class="grid h-full w-full grid-cols-1 grid-rows-1 justify-items-center">
	<div class="grid w-full max-w-2xl grid-rows-[auto_1fr] gap-3 overflow-hidden px-3 pt-3 sm:px-4">
		<header class="flex items-center gap-3">
			<a href="/" class="flex flex-1 items-center gap-2.5">
				<span
					class="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-orange-400 to-rose-500 text-white shadow-md"
				>
					<Music class="h-5 w-5" />
				</span>
				<span class="grid leading-tight">
					<span class="text-xl font-bold text-stone-900 sm:text-2xl">Open සිංහල Lyrics</span>
					<span class="text-xs text-stone-500">Sinhala song lyrics, offline</span>
				</span>
			</a>
			{#if !songState.isLoadingSongs && songState.songs}
				<div class="dropdown dropdown-end">
					<div tabindex="0" role="button" class="btn btn-ghost btn-circle" aria-label="Menu">
						<MoreVertical class="h-5 w-5" />
					</div>
					<ul class="dropdown-content menu rounded-box z-[1] w-52 bg-white p-2 shadow-lg">
						<li>
							<a href={ARTISTS_HASH} class="flex items-center gap-2" onclick={closeMenu}>
								<Users class="h-4 w-4" />
								Artists
							</a>
						</li>
						<li>
							<a href="#download" class="flex items-center gap-2" onclick={closeMenu}>
								<RefreshCcw class="h-4 w-4" />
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
			</div>
		{:else}
			{@render children()}
		{/if}
	</div>
</div>
