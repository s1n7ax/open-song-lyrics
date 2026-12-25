export { default as Player } from './player.svelte';
export { default as PlayerControls } from './player-controls.svelte';

/** Whether an event's target is the player's video. */
export const isPlayerVideo = (target: EventTarget | null) =>
	target instanceof Element && target.closest('[data-player-video]') !== null;
