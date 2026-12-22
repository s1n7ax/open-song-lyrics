# Song fix

Checks every song of the songs file, `static/lyrics.json`, against lyrics found on the web, and fixes it: copies of one song become one song under its original singer ([ADR 0007](../../docs/adr/0007-the-corpus-keeps-only-the-original-singers-copy-of-a-song.md)), and typing mistakes are corrected against the web text, which is a reference and never replaces ours ([ADR 0008](../../docs/adr/0008-lyrics-are-corrected-against-web-sources-not-replaced-by-them.md)).

[`FIXES.md`](FIXES.md) lists every change with why and the web page it came from, every song no source holds, and every set of copies left alone. It is generated; edit [`lists/rejected.json`](lists/rejected.json), [`lists/titles.json`](lists/titles.json) or the script instead.

## Lyrics sources

- **lankawebsites.com/lyrics** — about 8,900 song pages, listed in its sitemap.
- **sinhalasongbook.com** — about 1,300 chord sheets, listed in its sitemap. Its `/wp-json/` API is not used: robots.txt disallows it.

[`fetch.js`](fetch.js) reads every song page into the page cache, `cache/`, which is never committed: only the corrections, each with its source page, go into the repo. The fetch obeys robots.txt, names itself, makes at most two requests per second per site, and resumes where it stopped. A full fetch takes about an hour and a half.

## What changes

- **Copies.** Songs are copies of one song when they share at least 40% of their distinct words (spelling variants folded, a word only one song uses not counted), and the smaller is not just a small part of the larger. A small part is a copy too, a short one, when the larger song has at least 70% of its words, unless the larger also holds a part of a different song: that is a medley, and all of them stay. One copy stays; the others are removed. Copies by different artists keep only the original singer's copy: the copy whose artists the sources credit, all of a duet's singers included. Two spellings of one singer's name count as one singer. When no source holds the song, or the sources credit no copy's artists or more than one copy's, every copy stays and `FIXES.md` lists the set as unresolved.
- **The copy that stays** keeps its own title, artists, credit and `track_id`. Its lyrics are the most complete copy's ([ADR 0003](../../docs/adr/0003-the-most-complete-duplicate-is-judged-by-its-distinct-lyrics.md)); of copies within 5 points, the one closest to the sources.
- **Words.** Each of our lines is lined up with the source's line, and a word is corrected only when it looks like a typo of the source's word. A correction needs two sources that agree. Where only one source has the song, or the sources differ, the correction is judged by how Sinhala text spells the word, counting every corpus song and source page: the source's standard joiner (`්‍ර`, `්‍ය`) is taken; a word no other song or page uses is corrected to a common one; and of two spellings of one word (ණ/න, ළ/ල, ද/ඳ, long and short vowels), the one used at least four times as often is taken. A word another source writes as we do, a long or short vowel at the end of a longer word (`ඉන්නෙ`/`ඉන්නේ`), and a hal sign added or dropped (`මල`/`මල්`) are not changed. Every other difference is listed in `FIXES.md` and not changed.
- **Corrections read and found wrong** are in [`lists/rejected.json`](lists/rejected.json), each with the reason, and the song's lyrics id when it is wrong in that song only, for example හඳ (the moon) wrongly "corrected" to හද (the heart).
- **Lines.** A line is added only when both sources have it and our text has no line like it, spelled or spaced differently.
- **Titles.** A Sinhala title word is corrected to the spelling of the song's own source-backed lyrics or a source's title, by the same rules; a correction to more than a spelling variant is made only when it brings the whole title closer, letter by letter, to the song's lyrics or a source's title: a word that is right elsewhere in the song can be wrong in the title. A title too garbled for this is corrected by reading the sources, in [`lists/titles.json`](lists/titles.json), each with the reason. An English title is replaced by a source's only when ours does not read as the Sinhala title, is not a shortened reading of it, and the source's reads exactly.

Line breaks, sections and repeat marks (`//`) stay as they are; the script checks this, and that every other song is unchanged, before it writes anything.

## Running it

```bash
pnpm songs:fetch                    # fill the page cache; run again until it reports 0 left
pnpm songs:fix static/lyrics.json static/lyrics.json --report scripts/song-fix/FIXES.md \
  --source "\`static/lyrics.json\` at commit <commit>"
```

`songs:fetch` takes `--max-seconds <n>` to stop after a while. `songs:fix` also writes the plan, [`lists/plan.json`](lists/plan.json): every song of the input with its status, sources and corrections. `pnpm test` checks the plan, the fixed songs file and the report.

The fix runs on the songs file as it was before the fix; run on its own output, it finds the copies already removed and the words already corrected, and its plan and report describe that run instead.
