<script lang="ts">
	import { ScrollArea } from '$lib/components/ui/scroll-area';
	import { playlistState, FAVORITES_ID } from '$lib/playlists/playlists.svelte';
	import { ChevronRight, Download, Heart, ListMusic, Plus, Upload } from '@lucide/svelte';

	let newName = $state('');
	let error = $state('');
	let fileInput: HTMLInputElement;

	const create = async (ev: SubmitEvent) => {
		ev.preventDefault();
		if (newName.trim()) await playlistState.create(newName);
		newName = '';
	};

	const onFile = async () => {
		const file = fileInput.files?.[0];
		if (!file) return;
		try {
			error = '';
			await playlistState.importFile(file);
		} catch (e) {
			error = (e as Error).message;
		}
		fileInput.value = '';
	};
</script>

<ScrollArea>
	<div class="grid gap-3 pb-6">
		<ul class="border-hairline divide-hairline divide-y overflow-hidden rounded-xl border bg-white">
			{#each playlistState.playlists as p (p.id)}
				<li>
					<a href="#playlist={p.id}" class="hover:bg-paper flex items-center gap-3 px-4 py-3.5">
						<span
							class="grid h-10 w-10 place-items-center rounded-lg {p.id === FAVORITES_ID
								? 'bg-margin/10 text-margin'
								: 'bg-violet/10 text-violet'}"
						>
							{#if p.id === FAVORITES_ID}<Heart class="h-5 w-5 fill-current" />{:else}<ListMusic class="h-5 w-5" />{/if}
						</span>
						<span class="grid flex-1">
							<span class="font-medium">{p.name}</span>
							<span class="text-muted text-sm">{p.songs.length} {p.songs.length === 1 ? 'song' : 'songs'}</span>
						</span>
						<ChevronRight class="text-muted h-5 w-5" />
					</a>
				</li>
			{/each}
		</ul>
		<form class="flex gap-2" onsubmit={create}>
			<input class="input flex-1" placeholder="New playlist name" bind:value={newName} />
			<button class="btn btn-primary" type="submit"><Plus class="h-4 w-4" />New playlist</button>
		</form>
		<div class="text-muted mt-4 grid gap-2 text-sm">
			<p>Playlists are saved on this device only. Export them to a file to keep a copy or move them to another phone.</p>
			<div class="flex gap-2">
				<button class="btn btn-outline btn-sm" onclick={() => playlistState.exportFile()}><Download class="h-4 w-4" />Export</button>
				<button class="btn btn-outline btn-sm" onclick={() => fileInput.click()}><Upload class="h-4 w-4" />Import</button>
				<input type="file" accept=".json,application/json" class="hidden" bind:this={fileInput} onchange={onFile} />
			</div>
			{#if error}<p class="text-error">{error}</p>{/if}
		</div>
	</div>
</ScrollArea>
