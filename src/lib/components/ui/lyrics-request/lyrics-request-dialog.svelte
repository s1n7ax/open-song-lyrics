<script lang="ts">
	import * as AlertDialog from '$lib/components/ui/alert-dialog';
	import { MAX_FIELD_LENGTH, requestLink } from '$lib/lyrics-request';
	import { ExternalLink } from '@lucide/svelte';

	interface Props {
		open: boolean;
		/** The search text; it fills the song name each time the form opens for a new search. */
		searchText: string;
		onClose: () => void;
	}

	let { open, searchText, onClose }: Props = $props();

	type Status = 'idle' | 'offline' | 'sent' | 'sent-lyrics-copied' | 'sent-lyrics-not-copied';

	let song = $state('');
	let artist = $state('');
	let lyrics = $state('');
	let status = $state<Status>('idle');
	let openedFor: string | null = null;

	// Fill the song name from the search when the form opens. The fields keep what the user typed
	// while the search stays the same, so they can send again if they did not finish on GitHub.
	$effect(() => {
		if (!open) return;
		const text = searchText.trim();
		if (text !== openedFor) {
			openedFor = text;
			song = text.slice(0, MAX_FIELD_LENGTH);
			artist = '';
			lyrics = '';
		}
		status = 'idle';
	});

	let canSend = $derived(song.trim() !== '');
	let link = $derived(requestLink({ song, artist, lyrics }));

	const onSend = (ev: MouseEvent) => {
		if (!navigator.onLine) {
			ev.preventDefault();
			status = 'offline';
			return;
		}
		status = 'sent';
		if (!link.lyricsLeftOut) return;
		// `navigator.clipboard` is missing outside secure contexts; treat that as a failed copy.
		Promise.resolve()
			.then(() => navigator.clipboard.writeText(lyrics.trim()))
			.then(
				() => (status = 'sent-lyrics-copied'),
				() => (status = 'sent-lyrics-not-copied')
			);
	};

	/** Middle-clicks open the link too, but fire `auxclick` instead of `click`. */
	const onAuxSend = (ev: MouseEvent) => {
		if (ev.button === 1) onSend(ev);
	};
</script>

<AlertDialog.Root
	{open}
	onOpenChange={(isOpen) => {
		if (!isOpen) onClose();
	}}
	closeOnOutsideClick={true}
>
	<AlertDialog.Content class="max-h-svh overflow-y-auto">
		<AlertDialog.Header class="text-left">
			<AlertDialog.Title class="font-book text-3xl font-bold">Request a song</AlertDialog.Title>
			<AlertDialog.Description>
				Tell us which song is missing. Sending opens GitHub with your request filled in; press
				<b>Submit new issue</b> there to finish. You need a GitHub account to submit.
			</AlertDialog.Description>
		</AlertDialog.Header>

		<form class="grid gap-3" onsubmit={(ev) => ev.preventDefault()}>
			<label class="grid gap-1">
				<span class="text-sm font-medium">Song name</span>
				<input
					class="input w-full text-base"
					name="song"
					required
					maxlength={MAX_FIELD_LENGTH}
					bind:value={song}
				/>
			</label>
			<label class="grid gap-1">
				<span class="text-sm font-medium">Artist <span class="text-muted">(optional)</span></span>
				<input
					class="input w-full text-base"
					name="artist"
					maxlength={MAX_FIELD_LENGTH}
					bind:value={artist}
				/>
			</label>
			<label class="grid gap-1">
				<span class="text-sm font-medium">Lyrics <span class="text-muted">(optional)</span></span>
				<textarea class="textarea h-40 w-full text-base" name="lyrics" bind:value={lyrics}
				></textarea>
			</label>
		</form>

		<div role="status" class="text-sm">
			{#if status === 'offline'}
				<p class="text-error">You're offline. Try again later, when you're back online.</p>
			{:else if status === 'sent'}
				<p>Finish on GitHub: press <b>Submit new issue</b> there.</p>
			{:else if status === 'sent-lyrics-copied'}
				<p>
					Your lyrics were too long for the link, so they were copied. On GitHub, paste them into
					the Lyrics box, then press <b>Submit new issue</b>.
				</p>
			{:else if status === 'sent-lyrics-not-copied'}
				<p class="text-error">
					Your lyrics were too long for the link and could not be copied. Copy them from the Lyrics
					box here, paste them into the Lyrics box on GitHub, then press <b>Submit new issue</b>.
				</p>
			{/if}
		</div>

		<AlertDialog.Footer class="gap-2">
			{#if canSend}
				<a
					class="btn btn-primary"
					href={link.url}
					target="_blank"
					rel="noopener"
					onclick={onSend}
					onauxclick={onAuxSend}
				>
					<ExternalLink class="h-4 w-4" />
					Send on GitHub
				</a>
			{:else}
				<button class="btn btn-primary" disabled>
					<ExternalLink class="h-4 w-4" />
					Send on GitHub
				</button>
			{/if}
			<AlertDialog.Cancel class="btn btn-ghost m-0">Close</AlertDialog.Cancel>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
