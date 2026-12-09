# The songs live in this repo and ship with the app

ADR 0001 left the cleaned `lyrics.json` to be copied into s1n7ax/sinhala-songs-corpus by hand, and the app kept downloading the corpus repo's file. The copy never happened, so the artist page shipped while the songs the app downloaded had no `artists` lists, and keeping two repos in step proved more work than it saves. So the songs file now lives in this repo as `static/lyrics.json`, is deployed with the app, and grows with it: songs are added and fixed by PRs to this repo. Refresh Songs downloads `/lyrics.json` from the app's own site. This replaces the "copied into the corpus repo" part of ADR 0001; the cleanup still happens in the data, not in the app.

## Considered Options

- **Keep the corpus repo as the source and check it in this repo's CI.** Rejected: every data fix needs a PR in a second repo before this one can go green.
- **Download from this repo's raw GitHub URL instead of the app's site.** Rejected: the app's own deploy already serves static files, and the songs then change exactly when the app does.

## Consequences

- `static/lyrics.json` started as `scripts/song-dedup/out/lyrics.json` (corpus commit `4be7d27`, artists cleaned, duplicates removed). The script outputs stay as the record of that cleanup; new songs go into `static/lyrics.json` only.
- `pnpm test` checks that every song in `static/lyrics.json` has the fields the app reads (`scripts/songs-check/`), so a broken hand edit fails the tests.
- The service worker does not precache the file on each deploy; IndexedDB keeps the downloaded songs.
- s1n7ax/sinhala-songs-corpus is no longer read by the app. Lyrics requests still open issues there (ADR 0003) until that is changed.
