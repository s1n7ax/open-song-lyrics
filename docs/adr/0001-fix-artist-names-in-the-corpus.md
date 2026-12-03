# Artist names are fixed in the corpus, not in the app

The corpus (s1n7ax/sinhala-songs-corpus `lyrics.json`) had the same artist spelled several ways, missing English names, and several singers in one artist field. We fix the data at the source: a cleanup script and its correction lists live in this repo, and the cleaned `lyrics.json` is copied into the corpus repo by hand. The app keeps reading the corpus as it is and applies no artist corrections of its own.

## Considered Options

- **Clean the names in the app when it downloads the songs.** Rejected: the corpus would stay messy for everyone else who uses it, and every correction would ship as app code.
- **Publish a cleaned copy of `lyrics.json` from this repo.** Rejected: two copies of the corpus, and new corpus songs appear only after the cleanup runs again.

## Consequences

- The work is only finished once someone copies the cleaned file into the corpus repo; this repo cannot push there.
- Merges and English names are explicit lists, reviewed in the PR. Nothing is merged by guessing at run time.
