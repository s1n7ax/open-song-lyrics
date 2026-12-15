<script lang="ts">
	import type { Song } from '../../../../state/songs.svelte';
	import { FAVORITES_ID, nameProblem, playlistSongCount } from '$lib/playlists/playlists';
	import { playlistState } from '$lib/playlists/playlist-state.svelte';
	import { Check, Heart, ListMusic, Plus, X } from '@lucide/svelte';
	import { onMount } from 'svelte';

	/** A sheet over the lyrics: tick the playlists that hold the song, or make a new one for it. */
	const { song, onClose }: { song: Song; onClose: () => void } = $props();
	let newName = $state('');
	let problem = $state<string | null>(null);
	let sheet: HTMLElement;

	onMount(() => sheet.focus());

	const create = async (ev: SubmitEvent) => {
		ev.preventDefault();
		problem = nameProblem(newName, playlistState.playlists);
		if (problem) return;
		const id = await playlistState.create(newName);
		await playlistState.add(id, song);
		newName = '';
	};

	/** Escape shuts this sheet only, not the lyrics under it. */
	const onKeydown = (ev: KeyboardEvent) => {
		if (ev.key !== 'Escape') return;
		ev.stopPropagation();
		onClose();
	};
</script>

<div
	class="absolute inset-0 z-20 grid items-end bg-black/30 sm:place-items-center sm:p-6"
	role="presentation"
	onclick={(ev) => {
		if (ev.target === ev.currentTarget) onClose();
	}}
	onkeydown={onKeydown}
>
	<div
		bind:this={sheet}
		class="grid max-h-full w-full grid-rows-[auto_minmax(0,1fr)_auto] gap-3 rounded-t-2xl bg-white p-5 pb-8 shadow-xl outline-none sm:max-w-md sm:rounded-2xl sm:pb-5"
		role="dialog"
		aria-modal="true"
		aria-label="Add to playlist"
		tabindex="-1"
	>
		<div class="flex items-center justify-between gap-2">
			<h3 class="font-book text-2xl font-bold">Add to playlist</h3>
			<button
				type="button"
				class="btn btn-ghost btn-circle btn-sm"
				onclick={onClose}
				aria-label="Done"><X class="h-5 w-5" /></button
			>
		</div>
		<ul class="-mx-2 grid content-start gap-0.5 overflow-y-auto">
			{#each playlistState.playlists as playlist (playlist.id)}
				{@const on = playlistState.has(playlist.id, song)}
				<li>
					<button
						type="button"
						role="checkbox"
						aria-checked={on}
						class="hover:bg-paper flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left"
						onclick={() => playlistState.toggle(playlist.id, song)}
					>
						<span
							class="grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 {on
								? 'border-violet bg-violet text-white'
								: 'border-rule'}"
						>
							{#if on}<Check class="h-4 w-4" />{/if}
						</span>
						<span class="shrink-0 {playlist.id === FAVORITES_ID ? 'text-margin' : 'text-violet'}">
							{#if playlist.id === FAVORITES_ID}
								<Heart class="h-4 w-4 fill-current" />
							{:else}
								<ListMusic class="h-4 w-4" />
							{/if}
						</span>
						<span class="min-w-0 flex-1 truncate">{playlist.name}</span>
						<span class="text-muted shrink-0 text-sm">{playlistSongCount(playlist)}</span>
					</button>
				</li>
			{/each}
		</ul>
		<form class="grid gap-1" onsubmit={create}>
			<div class="flex gap-2">
				<input
					class="input min-w-0 flex-1 text-base"
					placeholder="New playlist name"
					aria-label="New playlist name"
					maxlength="100"
					bind:value={newName}
					oninput={() => (problem = null)}
				/>
				<button class="btn btn-primary" type="submit"><Plus class="h-4 w-4" />Create</button>
			</div>
			{#if problem}<p class="text-error text-sm" role="alert">{problem}</p>{/if}
		</form>
	</div>
</div>
