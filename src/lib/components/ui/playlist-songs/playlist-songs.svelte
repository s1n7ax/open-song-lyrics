<script lang="ts">
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import SongCard from '$lib/components/ui/song-card/song-card.svelte';
	import SongPopup from '$lib/components/ui/song-popup/song-popup.svelte';
	import { playlistState, songsByKey, FAVORITES_ID } from '$lib/playlists/playlists.svelte';
	import type { Song } from '../../../../state/songs.svelte';
	import { ChevronLeft, GripVertical, MoreVertical, Trash2, X } from '@lucide/svelte';
	import { goto } from '$app/navigation';

	const { id, songs }: { id: string; songs: Song[] } = $props();
	const playlist = $derived(playlistState.playlists.find((p) => p.id === id));
	const byKey = $derived(songsByKey(songs));
	let selected = $state<Song | null>(null);
	let open = $state(false);

	// Drag to reorder, by the grip handle.
	let dragFrom = $state<number | null>(null);
	let dragOver = $state<number | null>(null);
	let rows: HTMLElement[] = $state([]);
	const startDrag = (ev: PointerEvent, i: number) => {
		ev.preventDefault();
		(ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
		dragFrom = i;
		dragOver = i;
	};
	const moveDrag = (ev: PointerEvent) => {
		if (dragFrom === null) return;
		const idx = rows.findIndex((r) => {
			const b = r?.getBoundingClientRect();
			return b && ev.clientY >= b.top && ev.clientY <= b.bottom;
		});
		if (idx >= 0) dragOver = idx;
	};
	const endDrag = async () => {
		if (dragFrom !== null && dragOver !== null && dragFrom !== dragOver)
			await playlistState.move(id, dragFrom, dragOver);
		dragFrom = dragOver = null;
	};

	const rename = async () => {
		const name = prompt('Rename playlist', playlist?.name);
		if (name?.trim()) await playlistState.rename(id, name);
	};
	const remove = async () => {
		if (confirm(`Delete the playlist "${playlist?.name}"? The songs stay in the app.`)) {
			await playlistState.remove(id);
			goto('#playlists');
		}
	};
</script>

<div class="grid h-full min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-3">
	<div class="grid gap-2">
		<a href="#playlists" class="text-violet flex items-center gap-0.5 justify-self-start text-sm hover:underline">
			<ChevronLeft class="h-4 w-4" />Playlists
		</a>
		{#if playlist}
			<div class="flex items-center gap-2">
				<h2 class="font-book flex-1 text-3xl leading-tight font-bold">{playlist.name}</h2>
				{#if id !== FAVORITES_ID}
					<div class="dropdown dropdown-end">
						<div tabindex="0" role="button" class="btn btn-ghost btn-circle btn-sm" aria-label="Playlist menu">
							<MoreVertical class="h-5 w-5" />
						</div>
						<ul class="dropdown-content menu rounded-box border-hairline z-[1] w-44 border bg-white p-1.5">
							<li><button onclick={rename}>Rename</button></li>
							<li><button class="text-error" onclick={remove}><Trash2 class="h-4 w-4" />Delete</button></li>
						</ul>
					</div>
				{/if}
			</div>
			<p class="text-muted text-sm">{playlist.songs.length} songs · drag <GripVertical class="inline h-3.5 w-3.5" /> to reorder</p>
		{/if}
	</div>
	{#if playlist}
		<ScrollArea>
			<ol class="grid gap-3 pb-6" onpointermove={moveDrag} onpointerup={endDrag} onpointercancel={endDrag}>
				{#each playlist.songs as saved, i (saved.key)}
					{@const song = byKey.get(saved.key)}
					<li
						bind:this={rows[i]}
						class="flex items-stretch gap-1 transition-transform {dragFrom === i ? 'opacity-60' : ''} {dragOver === i && dragFrom !== null && dragFrom !== i ? 'border-violet rounded-xl border-t-4' : ''}"
					>
						<button
							class="text-muted grid w-8 shrink-0 cursor-grab touch-none place-items-center"
							aria-label="Drag to reorder"
							onpointerdown={(ev) => startDrag(ev, i)}><GripVertical class="h-5 w-5" /></button
						>
						<div class="relative min-w-0 flex-1">
							{#if song}
								<a href="/#" role="button" onclick={(ev) => { ev.preventDefault(); selected = song; open = true; }}>
									<SongCard {song} />
								</a>
							{:else}
								<div class="border-hairline bg-paper rounded-xl border border-dashed px-4 py-3 opacity-80">
									<p class="font-book text-xl font-bold">{saved.title_si}</p>
									<p class="text-muted text-sm">{saved.credit} · no longer available</p>
								</div>
							{/if}
						</div>
						<button
							class="text-muted hover:text-error grid w-8 shrink-0 place-items-center"
							aria-label="Remove from playlist"
							onclick={() => playlistState.removeAt(id, i)}><X class="h-5 w-5" /></button
						>
					</li>
				{:else}
					<p class="text-muted p-2">No songs yet. Open a song's lyrics and tap {id === FAVORITES_ID ? 'Favorite' : 'Playlist'} to add it here.</p>
				{/each}
			</ol>
		</ScrollArea>
	{:else}
		<p class="text-muted p-2">This playlist no longer exists.</p>
	{/if}
</div>

{#if selected}
	<SongPopup song={selected} {open} onClose={() => (open = false)} />
{/if}
