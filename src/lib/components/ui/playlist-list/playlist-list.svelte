<script lang="ts">
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import {
		FAVORITES_ID,
		playlistHash,
		playlistSongCount,
		PlaylistFileError
	} from '$lib/playlists/playlists';
	import { playlistState } from '$lib/playlists/playlist-state.svelte';
	import { ChevronRight, Download, Upload } from '@lucide/svelte';
	import NewPlaylistForm from '$lib/components/ui/new-playlist-form/new-playlist-form.svelte';
	import PlaylistIcon from '$lib/components/ui/playlist-icon/playlist-icon.svelte';

	let importStatus = $state<{ ok: boolean; text: string } | null>(null);
	let fileInput: HTMLInputElement;

	const onFile = async () => {
		const file = fileInput.files?.[0];
		fileInput.value = '';
		if (!file) return;
		try {
			await playlistState.import(file);
			importStatus = { ok: true, text: `Imported the playlists from ${file.name}.` };
		} catch (error) {
			if (!(error instanceof PlaylistFileError)) throw error;
			importStatus = { ok: false, text: error.message };
		}
	};
</script>

<ScrollArea>
	<div class="grid gap-4 pb-6">
		<ul class="border-hairline divide-hairline divide-y overflow-hidden rounded-xl border bg-white">
			{#each playlistState.playlists as playlist (playlist.id)}
				<li>
					<a
						href={playlistHash(playlist.id)}
						class="hover:bg-paper flex items-center gap-3 px-4 py-3.5"
					>
						<span
							class="grid h-10 w-10 shrink-0 place-items-center rounded-lg {playlist.id ===
							FAVORITES_ID
								? 'bg-margin/10'
								: 'bg-violet/10'}"
						>
							<PlaylistIcon id={playlist.id} />
						</span>
						<span class="grid min-w-0 flex-1">
							<span class="truncate font-medium">{playlist.name}</span>
							<span class="text-muted text-sm">{playlistSongCount(playlist)}</span>
						</span>
						<ChevronRight class="text-muted h-5 w-5 shrink-0" />
					</a>
				</li>
			{/each}
		</ul>
		<NewPlaylistForm button="New playlist" />
		<section class="border-rule text-muted grid gap-2 border-t pt-4 text-sm">
			<p>
				Playlists are kept on this device only. Export them to a file to keep a copy, or to move
				them to another phone and import them there.
			</p>
			<div class="flex flex-wrap gap-2">
				<button class="btn btn-outline btn-sm" onclick={() => playlistState.export()}>
					<Download class="h-4 w-4" />Export playlists
				</button>
				<button class="btn btn-outline btn-sm" onclick={() => fileInput.click()}>
					<Upload class="h-4 w-4" />Import playlists
				</button>
				<input
					type="file"
					accept=".json,application/json"
					class="hidden"
					aria-label="Playlist file"
					bind:this={fileInput}
					onchange={onFile}
				/>
			</div>
			{#if importStatus}
				<p class={importStatus.ok ? 'text-success' : 'text-error'} role="status">
					{importStatus.text}
				</p>
			{/if}
		</section>
	</div>
</ScrollArea>
