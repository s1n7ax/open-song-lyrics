# Artist cleanup

Cleans the artist names in the corpus's `lyrics.json` ([s1n7ax/sinhala-songs-corpus](https://github.com/s1n7ax/sinhala-songs-corpus)), so each artist has one Sinhala and one English spelling and each singer of a duet is listed separately. See [ADR 0001](../../docs/adr/0001-fix-artist-names-in-the-corpus.md) for why the corpus is fixed at the source.

`out/lyrics.json` is the cleaned file, made from corpus commit `4be7d27555dcdd0ae839d732a672b82ac83884d0`. The [song dedup](../song-dedup/README.md) then removes duplicate songs from it; its `out/lyrics.json` became the app's songs file, `static/lyrics.json` ([ADR 0004](../../docs/adr/0004-the-songs-live-in-this-repo.md)).

## What changes

Only the artist fields of each song:

- `artist_name_si` keeps the song's full credit, with every name in its chosen spelling and the separators written one way (`සහ`, `සමග`, `feat.`, `,`, `/`, `x`).
- `artist_name_en` is the same credit in English, written from the chosen English names (`&`, `with`, `feat.`, `,`, `/`, `x`). No song is left without one.
- `artists` is new: each artist on the song, once, as `{ "name_si": …, "name_en": … }`. An act counts as one artist. A credit that names no artist (`Unknown`) gives an empty list.

Every other field and every other line of the file stay as they are; the script checks this before it writes anything.

## The lists

- [`lists/artists.json`](lists/artists.json): every artist with its chosen Sinhala (`si`) and English (`en`) spelling. `kind: "act"` marks singers who count as one artist; `kind: "none"` marks a credit that names no artist. `written: "en"` or `"si"` marks a spelling that was written for this cleanup because the corpus had none.
- [`lists/merges.json`](lists/merges.json): each other spelling found in the corpus's Sinhala field → the chosen Sinhala spelling. A value can name several artists (`A සහ B`) when one corpus entry hides two. Some Sinhala fields held the name in English letters (`Funky Dirt`); such an entry is replaced in the Sinhala field, and the same text can still be the artist's English name.
- [`LISTS.md`](LISTS.md): the acts, the merges, and the written names, as tables to review. It is generated; edit the two lists above instead.

Nothing is merged by guessing: a name that is on neither list stops the run and is named in the error, and so does a list entry that breaks the one-spelling-per-artist rule.

## Running it

```bash
curl -o /tmp/lyrics.json https://raw.githubusercontent.com/s1n7ax/sinhala-songs-corpus/4be7d27555dcdd0ae839d732a672b82ac83884d0/lyrics.json
pnpm artists:clean /tmp/lyrics.json scripts/artist-cleanup/out/lyrics.json \
  --report scripts/artist-cleanup/LISTS.md \
  --source "s1n7ax/sinhala-songs-corpus commit 4be7d27555dcdd0ae839d732a672b82ac83884d0"
```

Running it again on its own output changes nothing. `pnpm test` checks the lists and the cleaned file.
