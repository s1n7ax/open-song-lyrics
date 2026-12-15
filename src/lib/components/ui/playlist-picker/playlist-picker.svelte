<script lang="ts">
	import { playlistState } from '$lib/playlists/playlists.svelte';
	import type { Song } from '../../../../state/songs.svelte';
	import { Check, Heart, Plus, X } from '@lucide/svelte';

	const { song, onClose }: { song: Song; onClose: () => void } = $props();
	let newName = $state('');

	const create = async (ev: SubmitEvent) => {
		ev.preventDefault();
		if (!newName.trim()) return;
		const id = await playlistState.create(newName);
		await playlistState.toggle(id, song);
		newName = '';
	};
</script>

<!-- A bottom sheet over the lyrics. -->
<div class="fixed inset-0 z-[60] grid items-end bg-black/30 sm:place-items-center" role="presentation" onclick={onClose}>
	<div
		class="grid w-full max-w-2xl gap-3 rounded-t-2xl bg-white p-5 pb-8 shadow-xl sm:rounded-2xl"
		role="dialog"
		aria-label="Add to playlist"
		tabindex="-1"
		onclick={(e) => e.stopPropagation()}
		onkeydown={() => {}}
	>
		<div class="flex items-center justify-between">
			<h3 class="text-lg font-bold">Add to playlist</h3>
			<button class="btn btn-ghost btn-circle btn-sm" onclick={onClose} aria-label="Close"><X class="h-5 w-5" /></button>
		</div>
		<ul class="grid max-h-[50svh] gap-1 overflow-y-auto">
			{#each playlistState.playlists as p (p.id)}
				{@const on = playlistState.has(p.id, song)}
				<li>
					<button
						class="hover:bg-paper flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left"
						onclick={() => playlistState.toggle(p.id, song)}
					>
						<span
							class="grid h-6 w-6 place-items-center rounded-md border-2 {on
								? 'border-violet bg-violet text-white'
								: 'border-hairline'}">{#if on}<Check class="h-4 w-4" />{/if}</span
						>
						{#if p.id === 'favorites'}<Heart class="text-margin h-4 w-4" />{/if}
						<span class="flex-1">{p.name}</span>
						<span class="text-muted text-sm">{p.songs.length}</span>
					</button>
				</li>
			{/each}
		</ul>
		<form class="flex gap-2" onsubmit={create}>
			<input class="input flex-1" placeholder="New playlist name" bind:value={newName} />
			<button class="btn btn-primary" type="submit"><Plus class="h-4 w-4" />Create</button>
		</form>
	</div>
</div>
