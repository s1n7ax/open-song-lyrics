<script lang="ts">
	import { nameProblem } from '$lib/playlists/playlists';
	import { playlistState } from '$lib/playlists/playlist-state.svelte';
	import { Plus } from '@lucide/svelte';

	/** The "New playlist name" box and its button. `onCreated` gets the id of the saved playlist. */
	const { buttonLabel, onCreated }: { buttonLabel: string; onCreated?: (id: string) => unknown } =
		$props();
	let newName = $state('');
	let problem = $state<string | null>(null);

	const create = async (ev: SubmitEvent) => {
		ev.preventDefault();
		problem = nameProblem(newName, playlistState.playlists);
		if (problem) return;
		// Empty the box before the save, not after it: the next name may be typed meanwhile.
		const name = newName;
		newName = '';
		const id = await playlistState.create(name).catch((error) => {
			newName ||= name;
			throw error;
		});
		await onCreated?.(id);
	};
</script>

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
		<button class="btn btn-primary" type="submit"><Plus class="h-4 w-4" />{buttonLabel}</button>
	</div>
	{#if problem}<p class="text-error text-sm" role="alert">{problem}</p>{/if}
</form>
