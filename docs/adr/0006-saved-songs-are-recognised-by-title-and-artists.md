# Saved songs are recognised by their Sinhala title and artists

A playlist must find its songs again after Refresh Songs downloads a newer corpus, and the corpus has no permanent song id (`track_id` repeats: 2,138 songs share id 1). We chose not to add one: a saved song is recognised by its Sinhala title and the Sinhala names of its artists, ignoring spacing and artist order. The playlist file stores the same fields, so it needs no ids either.

## Considered Options

- **Add a permanent `id` to every song in `static/lyrics.json`.** Rejected by the user: it changes the songs file and every song added later needs one.

## Consequences

- Fixing a song's Sinhala title or artists in the corpus makes it an unavailable song in every playlist that holds it.
- Three pairs of different songs share a title and artists (see `scripts/song-dedup/DUPLICATES.md`); saving one of a pair saves the other too.
- Songs downloaded before the corpus had artist lists are recognised by their credit, so they match the refreshed corpus only when the credit names one artist exactly.
