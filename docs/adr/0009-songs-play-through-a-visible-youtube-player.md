# Songs play through a visible YouTube player

Listeners asked for audio only, without logging in to anything, and the app has no server and no rights to host recordings. YouTube can be embedded and controlled without a login, but its developer policies forbid separating the audio from the video and playing from a player that is not displayed. So a song plays in a YouTube video that stays visible, at least 200 by 200 pixels, with the app's own controls always showing on top of it, as in YouTube's own player.

## Considered Options

- **Hide the video and show only the controls.** Rejected by the user: it breaks YouTube's policies, and YouTube could block playback for the site at any time.
- **Put the controls beside or below the video.** Rejected by the user, who wants the look of YouTube's player with controls that never hide. YouTube's own controls cannot do that: they hide by themselves.

## Consequences

- Controls on top of the video break YouTube's [rule against overlays](https://developers.google.com/youtube/terms/required-minimum-functionality), so YouTube could block playback for the site at any time. The user accepted that risk. If it happens, move the controls below the video.
- The controls can cover YouTube's own buttons, such as the one that skips an advertisement. Taps between the controls go through to the video.
- The video takes screen space while a song plays, mostly on phones. Do not shrink or hide it to win that space back, and cover it with nothing but the controls.
- A song cannot play with the screen locked or the app in the background, and playing always needs the internet.
