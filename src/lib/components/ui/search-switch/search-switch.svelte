<script lang="ts">
	import { ARTISTS_HASH } from '$lib/utils/artists';
	import { Music, Users, ListMusic } from '@lucide/svelte';

	type Target = 'songs' | 'artists' | 'playlists';
	const { current }: { current: Target } = $props();
</script>

{#snippet link(target: Target, href: string, label: string, Icon: typeof Music)}
	<a
		{href}
		class="flex items-center justify-center gap-2 rounded-lg py-2 font-medium transition-colors {current ===
		target
			? 'text-ink bg-white shadow-[0_1px_2px_rgba(37,33,79,0.12)]'
			: 'text-muted hover:text-ink'}"
		aria-current={current === target ? 'page' : undefined}
	>
		<Icon class="h-4 w-4 {current === target ? 'text-violet' : ''}" />
		{label}
	</a>
{/snippet}

<nav class="bg-hairline grid grid-cols-3 gap-1 rounded-xl p-1" aria-label="Search">
	{@render link('songs', '/', 'Songs', Music)}
	{@render link('artists', ARTISTS_HASH, 'Artists', Users)}
	{@render link('playlists', '#playlists', 'Playlists', ListMusic)}
</nav>
