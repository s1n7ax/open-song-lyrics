<script lang="ts">
	import { ARTISTS_HASH } from '$lib/utils/artists';
	import { Music, Users } from '@lucide/svelte';

	const { current }: { current: 'songs' | 'artists' } = $props();
</script>

{#snippet link(target: 'songs' | 'artists', href: string, label: string, Icon: typeof Music)}
	<a
		{href}
		class="tab gap-2 text-lg"
		class:tab-active={current === target}
		aria-current={current === target ? 'page' : undefined}
	>
		<Icon class="h-5 w-5" />
		{label}
	</a>
{/snippet}

<nav class="tabs tabs-box grid grid-cols-2" aria-label="Search">
	{@render link('songs', '/', 'Songs', Music)}
	{@render link('artists', ARTISTS_HASH, 'Artists', Users)}
</nav>
