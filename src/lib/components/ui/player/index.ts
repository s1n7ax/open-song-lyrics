export { default as Player } from './player.svelte';
export { default as PlayerControls } from './player-controls.svelte';

/** Whether an event's target is the player: its video, or the band beside it. */
export const isPlayer = (target: EventTarget | null) =>
	target instanceof Element && target.closest('[data-player-band]') !== null;
