<script lang="ts">
	import type { SongArtist } from '../../../../state/songs.svelte';
	import { initials, pictureFor } from '$lib/utils/artist-pictures';
	import { cn } from '$lib/utils';

	/**
	 * `large` for the artist page header, `small` next to a name. `shown` tells whether the photo
	 * (not the placeholder) is on screen, so its picture attribution can follow it.
	 */
	let {
		artist,
		size = 'small',
		shown = $bindable(false)
	}: { artist: SongArtist; size?: 'small' | 'large'; shown?: boolean } = $props();

	const picture = $derived(pictureFor(artist.name_si));
	let failedSrc = $state<string | null>(null);
	const src = $derived(picture && (size === 'large' ? picture.large : picture.small));
	const showImage = $derived(src !== undefined && failedSrc !== src);
	$effect(() => {
		shown = showImage;
	});
	const box = $derived(
		size === 'large' ? 'h-24 w-24 rounded-xl text-3xl' : 'h-10 w-10 rounded-full text-base'
	);
</script>

{#if showImage}
	<!-- crossorigin keeps the response readable, so the service worker can keep it for offline use. -->
	<img
		{src}
		alt={artist.name_en}
		crossorigin="anonymous"
		loading="lazy"
		class={cn('bg-hairline shrink-0 object-cover object-top', box)}
		onerror={() => (failedSrc = src ?? null)}
	/>
{:else}
	<span
		class={cn(
			'bg-hairline font-book text-violet grid shrink-0 place-items-center font-bold select-none',
			box
		)}
		aria-hidden="true">{initials(artist.name_en, artist.name_si)}</span
	>
{/if}
