# Song dedup

Removes duplicate songs from the artist-cleaned corpus, so each song is in `lyrics.json` once. It runs after the [artist cleanup](../artist-cleanup/README.md) and reads its output, because duplicates are matched by the cleaned `artists` list. See [ADR 0001](../../docs/adr/0001-fix-artist-names-in-the-corpus.md) for why the corpus is fixed at the source, and [ADR 0003](../../docs/adr/0003-the-most-complete-duplicate-is-judged-by-its-distinct-lyrics.md) for how the copy that stays is chosen.

`out/lyrics.json` is the de-duplicated file, made from `scripts/artist-cleanup/out/lyrics.json`. It became the app's songs file, `static/lyrics.json`, which now grows on its own ([ADR 0004](../../docs/adr/0004-the-songs-live-in-this-repo.md)).

## What changes

- Songs with the same Sinhala title (ignoring spacing, punctuation and joiner characters) and the same artists (the `artists` list, in any order) are one match. Songs credited to no artist are never matched.
- Copies in a match whose lyrics share less than 40% of their real words are different songs: all of them stay, and the table lists them.
- From each set of duplicates one copy stays and the others are removed. The copy that stays keeps its own title, credit, artists, `track_id` and lyrics.
- A field the kept song has empty is filled from the most complete removed copy that has it. The album's English and Sinhala names move together, and so do `track_rating` and `artist_rating`. A field the kept song already has is never overwritten.

Every other song and every other line of the file stay as they are; the script checks this before it writes anything.

## How the copy that stays is chosen

Each copy's lyrics are reduced to their distinct words, with Sinhala spelling variants folded together (ණ/න, ළ/ල, aspirated consonants, long and short vowels). A word counts only if at least 3 corpus songs use it or another copy of the set has it, so garbled text adds nothing, and a verse written out again instead of marked with `//` adds nothing either. A copy's score is its share of the set's counted words.

- When the copies have the same words, the copy with the most fields filled in stays, then the first in the file.
- When one copy scores at least 5 points more than every other, it stays.
- Otherwise the copies were read and the pick written to [`lists/picks.json`](lists/picks.json): the set's title and artists, the lyrics id of the copy that stays (the first 8 hex digits of the SHA-256 of its `lyrics`), and the reason. A close set with no pick stops the run, and so does a pick that names no copy of its set. A pick that matches no set is reported but does not stop the run, since on the script's own output no set is left.

[`DUPLICATES.md`](DUPLICATES.md) lists every set, the copy kept, the copies removed, why, and every field the kept song took, plus the matches left alone as different songs. It is generated; edit the picks or the script instead.

## Running it

```bash
pnpm songs:dedup scripts/artist-cleanup/out/lyrics.json scripts/song-dedup/out/lyrics.json \
  --report scripts/song-dedup/DUPLICATES.md \
  --source "the artist-cleaned \`scripts/artist-cleanup/out/lyrics.json\` (corpus commit 4be7d27555dcdd0ae839d732a672b82ac83884d0)"
```

Running it again on its own output changes nothing. `pnpm test` checks the picks, the de-duplicated file and the table.
