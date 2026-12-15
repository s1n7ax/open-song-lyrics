# Playlists stay on the device; a file moves them

Users save songs into playlists, and the app has no accounts or server: it is a static site that keeps the corpus in the browser. So playlists live only in the browser that made them, work offline and need no sign-in, and the playlist file (export and import) is the only way to back them up or move them to another phone. Playlists are private: there is no sharing.

## Considered Options

- **Sync across devices with an account.** Rejected: it needs sign-in and a server the app does not have, for a feature that works without them.
- **Share a playlist as a link.** Rejected for now: playlists are private to the user.

## Consequences

- Clearing the browser's data deletes the playlists unless the user exported a playlist file first.
- The playlist file is a format users keep: a later version of the app must still import files exported by earlier ones.
- Refresh Songs replaces the corpus but never the playlists, so a playlist can hold songs the new corpus no longer has (unavailable songs).
