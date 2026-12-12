<script lang="ts">
	export const prerender = true;
	import { onMount } from 'svelte';
	import '../fonts.css';
	import '../app.css';
	import { songState } from '../state/songs.svelte';
	import Spinner from '$lib/components/ui/spinner/spinner.svelte';
	import { SongDao } from '$lib/dao/song-dao';
	import { RefreshCcw, MoreVertical, Users } from '@lucide/svelte';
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
	<div class="grid w-full max-w-2xl grid-rows-[auto_1fr] gap-4 overflow-hidden px-4 pt-3 sm:px-6 sm:pt-6">
		<header class="flex items-center gap-3 border-b-2 border-ink pb-2">
			<a href="/" class="flex-1 font-book text-2xl leading-tight font-bold text-ink sm:text-3xl">
				Open සිංහල Lyrics
			</a>
			{#if !songState.isLoadingSongs && songState.songs}
				<div class="dropdown dropdown-end">
					<div tabindex="0" role="button" class="btn btn-ghost btn-circle btn-sm" aria-label="Menu">
						<MoreVertical class="h-5 w-5" />
					</div>
					<ul
						class="dropdown-content menu z-[1] mt-1 w-52 rounded-box border border-hairline bg-white p-1.5 shadow-[0_8px_24px_rgba(37,33,79,0.12)]"
					>
						<li>
							<a href={ARTISTS_HASH} class="flex items-center gap-2" onclick={closeMenu}>
								<Users class="h-4 w-4 text-violet" />
								Artists
							</a>
						</li>
						<li>
							<a href="#download" class="flex items-center gap-2" onclick={closeMenu}>
								<RefreshCcw class="h-4 w-4 text-violet" />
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
