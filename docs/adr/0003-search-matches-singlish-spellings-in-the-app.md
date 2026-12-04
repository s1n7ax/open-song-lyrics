# Search matches Singlish spellings in the app, not by fixing titles in the corpus

Artist names were fixed at the source (ADR 0001). Song titles are not: the English titles in the corpus use every Singlish spelling style, and some are a different line of the song altogether. Search therefore reduces both the query and every song's titles, artist and lyrics to one spelling-free form in the app, so `wi` and `vi` (and Sinhala script) match the same songs. Nobody has to normalise the corpus's English titles.

## Considered Options

- **Rewrite every English title to one spelling in the corpus.** Rejected: thousands of titles to fix by hand, and users would still type their own spelling, so search would need the same tolerance anyway.
- **Store extra spelling variants per song in the corpus.** Rejected: it grows the download, and it changes the corpus format for every other reader.

## Consequences

- The spelling rules live in the app's code and ship with app releases; adding a rule needs no corpus change.
- Because lyrics are searched too, the app must transliterate the full Sinhala lyrics on the device; that work runs off the main thread so typing never freezes.
