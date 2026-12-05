# Corpus check

Checks that the corpus `lyrics.json` has every field the app reads, with a type the app handles. CI runs it on every pull request and every push to `main` (the workflow below) against the live corpus, the same file the app downloads ([`src/lib/corpus-url.js`](../../src/lib/corpus-url.js)). See [ADR 0004](../../docs/adr/0004-ci-checks-the-live-corpus.md) for why.

## What it checks

- The file is a non-empty list of song objects.
- `track_name_si` is a string.
- `track_name_en`, `artist_name_si` and `artist_name_en` are strings or `null` (the app reads `null` as empty).
- `lyrics` is a list of sections, each a list of string lines.
- `artists` is a list (empty is fine: the song is credited to no artist), and each entry has a non-empty string `name_si` and a string `name_en`.

Fields the app never reads (`track_id`, ratings, albums) are not checked.

## Running it

```bash
pnpm corpus:check                                      # the live corpus
pnpm corpus:check scripts/song-dedup/out/lyrics.json   # a local file
```

It prints one line per problem — the field, how many songs have it, and the first such song — and exits 1. A download or JSON error also exits 1. `pnpm test` runs the check's unit tests on fixtures and on the cleaned file, without the network.

## When it fails

The corpus is behind or broken. Fix it in s1n7ax/sinhala-songs-corpus, not here: do not make the check optional.

## The CI workflow

`.github/workflows/corpus.yml` runs the check. Board agents cannot change files under `.github/`, so its content is written here; a maintainer copies it into place:

```yaml
name: Corpus

# Fails when the live corpus, the lyrics.json the app downloads, lacks a field the app reads
# (ADR 0004). It can turn red with no change in this repo: fix the corpus, not this check.
on:
  pull_request:
  push:
    branches: 'main'

jobs:
  corpus_check:
    runs-on: ubuntu-latest
    # A stalled download should fail the check, not hold the run for hours.
    timeout-minutes: 10
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Install Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 20

      # The check uses only Node's standard library, so no install step is needed.
      - name: Check the live corpus
        run: node scripts/corpus-check/cli.js
```
