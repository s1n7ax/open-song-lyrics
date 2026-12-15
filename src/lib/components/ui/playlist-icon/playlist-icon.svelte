<script lang="ts">
	import { FAVORITES_ID } from '$lib/playlists/playlists';
	import { Heart, ListMusic } from '@lucide/svelte';

	/** A red heart for Favorites, a violet list for the user's playlists. */
	const { id, class: className = 'h-5 w-5' }: { id: string; class?: string } = $props();
</script>

{#if id === FAVORITES_ID}
	<span class="text-margin"><Heart class="{className} fill-current" /></span>
{:else}
	<span class="text-violet"><ListMusic class={className} /></span>
{/if}
