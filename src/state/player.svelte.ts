import { browser } from '$app/environment';
import { SvelteSet } from 'svelte/reactivity';
import { loadRecordings, recordingOf, type Recordings } from '$lib/player/recordings';
import {
	loadYouTubeApi,
	PlaybackState,
	UNPLAYABLE_ERRORS,
	type YouTubePlayer
} from '$lib/player/youtube';
import { songKey } from '$lib/playlists/playlists';
import type { Song } from './songs.svelte';

/**
 * - `blocked`: the browser did not let the sound start by itself; a tap on the video starts it.
 * - `failed`: YouTube cannot play this video.
 * - `offline`: the device has no internet.
 * - `unreachable`: YouTube did not answer.
 */
export type PlayerStatus =
	| 'loading'
	| 'playing'
	| 'paused'
	| 'blocked'
	| 'failed'
	| 'offline'
	| 'unreachable';

const POLL_MS = 250;
/** YouTube reports the old position for a moment after a jump; it is ignored for this long. */
const SEEK_SETTLE_MS = 700;
/** How long YouTube may take to show its player before the app gives up. */
const READY_TIMEOUT_MS = 20_000;

/** The player: the one song that plays, wherever in the app it was started. */
class PlayerState {
	/** Null until the list has loaded. */
	recordings = $state.raw<Recordings | null>(null);
	/** The song in the player, or null when the player is closed. */
	song = $state.raw<Song | null>(null);
	status = $state<PlayerStatus>('paused');
	time = $state(0);
	/** 0 until YouTube tells it. */
	duration = $state(0);
	volume = $state(100);
	muted = $state(false);
	/** Whether the opened lyrics show the controls; the layout leaves them out then. */
	controlsInLyrics = $state(false);
	/** Whether YouTube's player is up, so the controls that need it work. */
	ready = $state(false);

	/** Songs whose video turned out not to play, until the app is loaded again. */
	#unplayable = new SvelteSet<string>();
	#songKey = $derived(this.song && songKey(this.song));
	#videoId = '';
	/** Where the video goes: an element of the layout that never moves, which would reload it. */
	#host: HTMLElement | null = null;
	#player: YouTubePlayer | null = null;
	#poll: ReturnType<typeof setInterval> | undefined;
	#readyTimer: ReturnType<typeof setTimeout> | undefined;
	#ignorePositionUntil = 0;

	async loadRecordings() {
		try {
			this.recordings = await loadRecordings();
		} catch (error) {
			console.error('The recordings could not be loaded', error);
			this.recordings = {};
		}
	}

	/** Whether the song gets a play button, rather than the "Find on YouTube" link. */
	canPlay(song: Song) {
		return (
			!!this.recordings &&
			recordingOf(this.recordings, song) !== undefined &&
			!this.#unplayable.has(songKey(song))
		);
	}

	isCurrent(song: Song) {
		return this.#songKey === songKey(song);
	}

	/** Whether the player is playing, or about to. */
	get active() {
		return this.song !== null && (this.status === 'playing' || this.status === 'loading');
	}

	/** YouTube's player once its functions work: it gains most of them only when it is ready. */
	get #readyPlayer() {
		return this.ready ? this.#player : null;
	}

	attach(host: HTMLElement) {
		this.#host = host;
		return () => (this.#host = null);
	}

	/** Plays the song; pauses or resumes it when it is already in the player. */
	toggle(song: Song) {
		if (!this.isCurrent(song)) this.#start(song);
		else if (this.active) this.pause();
		else this.resume();
	}

	pause() {
		this.status = 'paused';
		this.#readyPlayer?.pauseVideo();
	}

	resume() {
		if (this.#readyPlayer && this.status !== 'failed') {
			this.status = 'loading';
			this.#readyPlayer.playVideo();
		} else if (this.song) this.#start(this.song);
	}

	/** Jumps to a position. `settled` is false while the position bar is still being dragged. */
	seek(seconds: number, settled = true) {
		if (!this.#readyPlayer || this.duration === 0) return;
		this.time = Math.min(Math.max(seconds, 0), this.duration);
		this.#ignorePositionUntil = settled ? performance.now() + SEEK_SETTLE_MS : Infinity;
		this.#readyPlayer.seekTo(this.time, settled);
	}

	setVolume(volume: number) {
		this.volume = volume;
		this.muted = volume === 0;
		this.#applyVolume();
	}

	toggleMute() {
		this.muted = !this.muted;
		// Unmuting at volume 0 would stay silent.
		if (!this.muted && this.volume === 0) this.volume = 100;
		this.#applyVolume();
	}

	close() {
		this.#removeVideo();
		this.song = null;
		this.status = 'paused';
	}

	#applyVolume() {
		this.#readyPlayer?.setVolume(this.volume);
		if (this.muted) this.#readyPlayer?.mute();
		else this.#readyPlayer?.unMute();
	}

	#removeVideo() {
		clearInterval(this.#poll);
		clearTimeout(this.#readyTimer);
		this.#player?.destroy();
		this.#player = null;
		this.#host?.replaceChildren();
		this.#videoId = '';
		this.ready = false;
	}

	#start(song: Song) {
		const videoId = this.recordings && recordingOf(this.recordings, song);
		if (!videoId) return;
		this.song = song;
		this.time = 0;
		this.duration = 0;
		this.#ignorePositionUntil = 0;

		if (!navigator.onLine) {
			this.#removeVideo();
			this.status = 'offline';
			return;
		}
		this.status = 'loading';
		if (this.#readyPlayer) {
			this.#videoId = videoId;
			this.#readyPlayer.loadVideoById(videoId);
			return;
		}
		// Still loading, or failed to: start over with this video.
		this.#removeVideo();
		this.#videoId = videoId;
		this.#readyTimer = setTimeout(() => this.#unreachable(), READY_TIMEOUT_MS);
		void this.#createPlayer(videoId);
	}

	#unreachable() {
		this.#removeVideo();
		this.status = 'unreachable';
	}

	async #createPlayer(videoId: string) {
		// The song was changed, or the player closed, since this began.
		const outdated = () => this.#videoId !== videoId || this.#player !== null;
		let api;
		try {
			api = await loadYouTubeApi();
		} catch {
			if (!outdated()) this.#unreachable();
			return;
		}
		if (outdated() || !this.#host) return;

		// YouTube replaces this element with its iframe.
		const target = document.createElement('div');
		this.#host.replaceChildren(target);
		const player: YouTubePlayer = new api.Player(target, {
			width: '100%',
			height: '100%',
			videoId,
			playerVars: { controls: 0, playsinline: 1, rel: 0, origin: location.origin },
			events: {
				onReady: () => {
					if (this.#player !== player) return;
					clearTimeout(this.#readyTimer);
					this.ready = true;
					this.#applyVolume();
					this.#poll = setInterval(() => this.#readPosition(), POLL_MS);
					if (this.status === 'loading') player.playVideo();
				},
				onStateChange: ({ data }) => {
					if (this.#player === player) this.#onStateChange(data);
				},
				onError: ({ data }) => {
					if (this.#player === player) this.#onError(data);
				},
				onAutoplayBlocked: () => {
					if (this.#player === player) this.status = 'blocked';
				}
			}
		});
		this.#player = player;
	}

	#readPosition() {
		if (!this.#player) return;
		this.duration = this.#player.getDuration() || 0;
		if (performance.now() < this.#ignorePositionUntil) return;
		this.time = Math.min(this.#player.getCurrentTime() || 0, this.duration);
	}

	#onStateChange(state: number) {
		if (state === PlaybackState.PLAYING) this.status = 'playing';
		else if (state === PlaybackState.PAUSED || state === PlaybackState.ENDED) {
			// A message about why nothing plays stays until something does.
			if (this.active) this.status = 'paused';
		}
	}

	#onError(code: number) {
		clearTimeout(this.#readyTimer);
		if (this.#songKey !== null && UNPLAYABLE_ERRORS.includes(code))
			this.#unplayable.add(this.#songKey);
		this.status = 'failed';
	}
}

export const playerState = new PlayerState();
if (browser) void playerState.loadRecordings();
