# The corpus keeps only the original singer's copy of a song

Some songs are in the corpus more than once under different artists: the original and one or more covers, usually with the same lyrics typed again. The user chose to keep one song, under its original singer (all of a duet's artists), found from web sources, and to remove the covers. A set whose original singer cannot be established online stays as it is and is listed in the fix report. This changes the earlier rule, in `scripts/song-dedup`, that copies with different artists are always different songs.

## Considered Options

- **Keep one song per artist.** Each singer's version stays on their artist page; only typos are fixed. Rejected by the user.
- **One song that lists every artist who sang it, like a duet.** Rejected: it credits cover singers as if they sang together.

## Consequences

- A cover singer's artist page loses those songs, and a playlist holding a cover shows it as an unavailable song (ADR 0006).
- Adding a cover later re-creates a duplicate; the fix report and its scripts are where the rule is applied.
