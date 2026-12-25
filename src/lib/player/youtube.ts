/** The part of YouTube's IFrame Player API the app uses, and the addresses it needs. */

/** What the listener agrees to by playing a video; the player must link to both. */
export const YOUTUBE_TERMS = 'https://www.youtube.com/t/terms';
export const GOOGLE_PRIVACY = 'https://policies.google.com/privacy';

/** https://developers.google.com/youtube/iframe_api_reference#Playback_status */
export const PlaybackState = { ENDED: 0, PLAYING: 1, PAUSED: 2 } as const;

/**
 * Errors that mean this video can never play here: it was removed or made private (100), or its
 * owner does not allow embedding (101, 150).
 */
export const UNPLAYABLE_ERRORS: readonly number[] = [100, 101, 150];

export interface YouTubePlayer {
	playVideo(): void;
	pauseVideo(): void;
	loadVideoById(videoId: string): void;
	seekTo(seconds: number, allowSeekAhead: boolean): void;
	getCurrentTime(): number;
	getDuration(): number;
	mute(): void;
	unMute(): void;
	setVolume(volume: number): void;
	destroy(): void;
}

interface PlayerOptions {
	width: string;
	height: string;
	videoId: string;
	playerVars: Record<string, string | number>;
	events: {
		onReady: () => void;
		onStateChange: (event: { data: number }) => void;
		onError: (event: { data: number }) => void;
		onAutoplayBlocked: () => void;
	};
}

export interface YouTubeApi {
	Player: new (element: HTMLElement, options: PlayerOptions) => YouTubePlayer;
}

declare global {
	interface Window {
		YT?: Partial<YouTubeApi>;
		onYouTubeIframeAPIReady?: () => void;
	}
}

const API_URL = 'https://www.youtube.com/iframe_api';

let api: Promise<YouTubeApi> | null = null;

/**
 * Loads YouTube's player script, once. Call it only after the listener taps play: nothing may go
 * to YouTube before that. A failed load is not kept, so the next call tries again.
 */
export const loadYouTubeApi = (): Promise<YouTubeApi> =>
	(api ??= new Promise<YouTubeApi>((resolve, reject) => {
		window.onYouTubeIframeAPIReady = () => resolve(window.YT as YouTubeApi);
		const script = document.createElement('script');
		script.src = API_URL;
		script.onerror = () => {
			script.remove();
			api = null;
			reject(new Error(`Could not load ${API_URL}`));
		};
		document.head.append(script);
	}));

/** Whether an address is YouTube's, so the service worker leaves the request alone. */
export const isYouTube = (url: URL) => /(^|\.)(youtube|ytimg)\.com$/.test(url.hostname);
