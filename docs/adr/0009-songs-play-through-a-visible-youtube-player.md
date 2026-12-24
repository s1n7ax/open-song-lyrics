# Songs play through a visible YouTube player

Listeners asked for audio only, without logging in to anything, and the app has no server and no rights to host recordings. YouTube can be embedded and controlled without a login, but its developer policies forbid separating the audio from the video and playing from a player that is not displayed. So a song plays in a small YouTube video that stays visible, at least 200 by 200 pixels, next to the app's own controls.

## Considered Options

- **Hide the video and show only the controls.** Rejected by the user: it breaks YouTube's policies, and YouTube could block playback for the site at any time.

## Consequences

- The video takes screen space while a song plays, mostly on phones. Do not shrink, cover or hide it to win that space back.
- A song cannot play with the screen locked or the app in the background, and playing always needs the internet.
