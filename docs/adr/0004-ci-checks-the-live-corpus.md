# CI checks the live corpus, not only this repo's files

The artist page shipped while the corpus still had no `artists` lists: every test read files in this repo, and the copy into s1n7ax/sinhala-songs-corpus that ADR 0001 left to be done by hand never happened. So this repo's CI downloads the live corpus `lyrics.json`, the file the app downloads, and fails when its songs lack a field the app reads. Changes to the corpus itself go through tickets and PRs on the corpus repo's own board project, not through this repo.

## Considered Options

- **No check; trust that the corpus gets updated.** Rejected: this is how the gap went unnoticed.
- **Test against the cleaned file committed in this repo.** Rejected: it passes while the live corpus is behind, which is exactly the failure that was missed.

## Consequences

- This repo's CI can turn red because of the corpus, with no change in this repo. That is intended: do not make the check optional or delete it as flaky. Fix the corpus instead.
- The check needs network access to raw.githubusercontent.com, so it runs in CI and on demand, not in `pnpm test`.
