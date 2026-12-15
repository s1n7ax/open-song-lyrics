<script lang="ts">
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import SongCard from '$lib/components/ui/song-card/song-card.svelte';
	import SongPopup from '$lib/components/ui/song-popup/song-popup.svelte';
	import {
		FAVORITES_ID,
		nameProblem,
		PLAYLISTS_HASH,
		playlistSongCount,
		savedKey,
		songsByKey
	} from '$lib/playlists/playlists';
	import { playlistState } from '$lib/playlists/playlist-state.svelte';
	import type { Song } from '../../../../state/songs.svelte';
	import { ChevronLeft, GripVertical, Pencil, Trash2, X } from '@lucide/svelte';
	import { goto } from '$app/navigation';
	import { tick } from 'svelte';

	const { id, songs }: { id: string; songs: Song[] } = $props();
	const playlist = $derived(playlistState.get(id));
	const byKey = $derived(songsByKey(songs));

	let selected = $state<Song | null>(null);
	let popupOpen = $state(false);

	// Reordering: drag a row's handle, or focus it and press the up and down arrows.
	let dragFrom = $state<number | null>(null);
	let dragOver = $state<number | null>(null);
	const rows: HTMLElement[] = $state([]);
	const handles: HTMLElement[] = $state([]);

	const startDrag = (ev: PointerEvent, i: number) => {
		ev.preventDefault();
		(ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
		dragFrom = dragOver = i;
	};
	const moveDrag = (ev: PointerEvent) => {
		if (dragFrom === null) return;
		const over = rows.findIndex((row) => {
			const box = row?.getBoundingClientRect();
			return box && ev.clientY >= box.top && ev.clientY <= box.bottom;
		});
		if (over >= 0) dragOver = over;
	};
	const endDrag = async () => {
		const [from, to] = [dragFrom, dragOver];
		dragFrom = dragOver = null;
		if (from !== null && to !== null) await playlistState.move(id, from, to);
	};
	const cancelDrag = () => (dragFrom = dragOver = null);

	const onHandleKey = async (ev: KeyboardEvent, i: number) => {
		const to = ev.key === 'ArrowUp' ? i - 1 : ev.key === 'ArrowDown' ? i + 1 : null;
		if (to === null || !playlist || to < 0 || to >= playlist.songs.length) return;
		ev.preventDefault();
		await playlistState.move(id, i, to);
		await tick();
		handles[to]?.focus();
	};

	// Rename and delete, in the app's own dialogs.
	let renaming = $state(false);
	let newName = $state('');
	let renameProblem = $state<string | null>(null);
	let deleting = $state(false);

	const startRename = () => {
		newName = playlist?.name ?? '';
		renameProblem = null;
		renaming = true;
	};
	const rename = async (ev: SubmitEvent) => {
		ev.preventDefault();
		renameProblem = nameProblem(newName, playlistState.playlists, id);
		if (renameProblem) return;
		await playlistState.rename(id, newName);
		renaming = false;
	};
	// Leave the page in the same update, so neither it nor the closing dialog shows the
	// playlist gone.
	const remove = () => {
		goto(PLAYLISTS_HASH);
		return playlistState.delete(id);
	};
</script>

<div class="grid h-full min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-3">
	<div class="grid gap-2">
		<a
			href={PLAYLISTS_HASH}
			class="text-violet flex items-center gap-0.5 justify-self-start text-sm hover:underline"
		>
			<ChevronLeft class="h-4 w-4" />Playlists
		</a>
		{#if playlist}
			<h2 class="font-book text-3xl leading-tight font-bold break-words">{playlist.name}</h2>
			<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
				<p class="text-muted flex-1 text-sm">{playlistSongCount(playlist)}</p>
				{#if id !== FAVORITES_ID}
					<button class="btn btn-ghost btn-sm" onclick={startRename}>
						<Pencil class="h-4 w-4" />Rename
					</button>
					<button class="btn btn-ghost btn-sm text-error" onclick={() => (deleting = true)}>
						<Trash2 class="h-4 w-4" />Delete
					</button>
				{/if}
			</div>
		{/if}
	</div>
	{#if playlist}
		<ScrollArea>
			<ol
				class="grid gap-3 pb-6"
				aria-label="Songs in {playlist.name}"
				onpointermove={moveDrag}
				onpointerup={endDrag}
				onpointercancel={cancelDrag}
			>
				{#each playlist.songs as saved, i (savedKey(saved))}
					{@const song = byKey.get(savedKey(saved))}
					<li
						bind:this={rows[i]}
						class="flex items-stretch gap-1 rounded-xl {dragFrom === i
							? 'opacity-50'
							: ''} {dragFrom !== null && dragOver === i && dragFrom !== i
							? 'outline-violet outline-2 outline-offset-2'
							: ''}"
					>
						<button
							bind:this={handles[i]}
							type="button"
							class="text-muted hover:text-ink grid w-8 shrink-0 cursor-grab touch-none place-items-center rounded-lg"
							aria-label="Move {saved.title_si}"
							title="Drag, or press the up and down arrows, to move"
							onpointerdown={(ev) => startDrag(ev, i)}
							onkeydown={(ev) => onHandleKey(ev, i)}><GripVertical class="h-5 w-5" /></button
						>
						<div class="min-w-0 flex-1">
							{#if song}
								<a
									href="/#"
									role="button"
									onclick={(ev) => {
										ev.preventDefault();
										selected = song;
										popupOpen = true;
									}}
								>
									<SongCard {song} />
								</a>
							{:else}
								<div
									class="border-rule bg-paper grid gap-1 rounded-xl border border-dashed px-4 pt-3 pb-3.5"
								>
									<h3 class="font-book text-ink/70 text-xl leading-snug font-bold break-words">
										{saved.title_si}
									</h3>
									{#if saved.title_en}<p class="text-muted truncate text-sm">
											{saved.title_en}
										</p>{/if}
									{#if saved.artists.length}
										<p class="font-book text-muted text-base">{saved.artists.join(', ')}</p>
									{/if}
									<p class="text-margin text-sm font-medium">No longer available</p>
								</div>
							{/if}
						</div>
						<button
							type="button"
							class="text-muted hover:text-error grid w-8 shrink-0 place-items-center rounded-lg"
							aria-label="Remove {saved.title_si} from {playlist.name}"
							title="Remove from this playlist"
							onclick={() => playlistState.removeAt(id, i)}><X class="h-5 w-5" /></button
						>
					</li>
				{:else}
					<p class="text-muted p-2">
						No songs yet. Open a song's lyrics and tap {id === FAVORITES_ID
							? 'the heart'
							: 'Add to playlist'} to save it here.
					</p>
				{/each}
			</ol>
		</ScrollArea>
	{:else}
		<p class="text-muted p-2">This playlist no longer exists.</p>
	{/if}
</div>

{#if selected}
	<SongPopup song={selected} open={popupOpen} onClose={() => (popupOpen = false)} />
{/if}

<AlertDialog.Root bind:open={renaming} closeOnOutsideClick={true}>
	<AlertDialog.Content>
		<form class="grid gap-4" onsubmit={rename}>
			<AlertDialog.Header class="text-left">
				<AlertDialog.Title class="font-book text-2xl font-bold">Rename playlist</AlertDialog.Title>
			</AlertDialog.Header>
			<label class="grid gap-1">
				<span class="text-sm font-medium">Name</span>
				<input
					class="input w-full text-base"
					maxlength="100"
					bind:value={newName}
					oninput={() => (renameProblem = null)}
				/>
				{#if renameProblem}<span class="text-error text-sm" role="alert">{renameProblem}</span>{/if}
			</label>
			<AlertDialog.Footer class="gap-2">
				<button class="btn btn-primary" type="submit">Save</button>
				<AlertDialog.Cancel class="btn btn-ghost m-0">Cancel</AlertDialog.Cancel>
			</AlertDialog.Footer>
		</form>
	</AlertDialog.Content>
</AlertDialog.Root>

<AlertDialog.Root bind:open={deleting} closeOnOutsideClick={true}>
	<AlertDialog.Content>
		<AlertDialog.Header class="text-left">
			<AlertDialog.Title class="font-book text-2xl font-bold"
				>Delete this playlist?</AlertDialog.Title
			>
			<AlertDialog.Description>
				“{playlist?.name}” and its list of songs will be deleted from this device. The songs stay in
				the app.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer class="gap-2">
			<button class="btn btn-error" onclick={remove}>Delete</button>
			<AlertDialog.Cancel class="btn btn-ghost m-0">Cancel</AlertDialog.Cancel>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
