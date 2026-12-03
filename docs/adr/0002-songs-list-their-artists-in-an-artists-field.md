# Songs list their artists in a new `artists` field

A song by several artists has to be listed under each of them, so the corpus needs its artists one by one. We keep `artist_name_si` and `artist_name_en` as the song's full credit, now with cleaned spellings, and add an `artists` list of `{ "name_si", "name_en" }`, one entry per artist (an act is one entry, and `Unknown` gives an empty list). Existing readers of the corpus, including this app, keep working unchanged; the artist page (#42) reads the new list.

## Considered Options

- **Turn `artist_name_si` and `artist_name_en` into lists.** Rejected: every reader of the corpus breaks until it is updated, and the app's Download breaks if the new corpus goes live before the app update ships.

## Consequences

- The credit and the list say the same thing twice. The cleanup script writes both from the same lists, so they cannot disagree.
