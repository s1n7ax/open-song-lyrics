# Artist pictures

Looks up a picture for every artist on the songs and writes the reviewed picture list the app ships, [`src/lib/data/artist-pictures.json`](../../src/lib/data/artist-pictures.json). The app shows each listed picture next to the artist's name and the picture attribution on the artist page. Every other artist shows their initials.

## Where the pictures come from

Only freely licensed photos from Wikimedia Commons, as the lead image of the artist's Wikipedia article:

1. **English Wikipedia**, the article titled with the artist's English name.
2. **Sinhala Wikipedia**, the article titled with the artist's Sinhala name.

The lead image must be a photo: some articles lead with the artist's signature, drawn as SVG, and those are skipped. An article found by name counts only when its short description (on Sinhala Wikipedia, its Wikidata description) names a Sri Lankan musician, singer, band, composer and the like, and it is not a disambiguation page. Matching by name alone found the wrong subject for about 30% of names: `Galaxies` got a galaxy and `Nero` the Roman emperor.

The list keeps, per artist, the two thumbnail addresses (~120 px and ~330 px), the Commons file page, the author and the licence, and the article it was found on so a reviewer can check the match. The pictures load from Wikimedia's servers; the service worker keeps each one seen for offline use.

## Fixing a match by hand

[`lists/pages.json`](lists/pages.json) maps an artist's Sinhala name to the article to take the picture from, `en:<title>` or `si:<title>`, skipping the musician check. Use it for an article the check rejects but that is the right person (the run prints those candidates), or for an article with another title. Map a name to `null` to never show a picture for that artist.

## Running it

```bash
pnpm artists:pictures
```

It reads `static/lyrics.json` and needs the network. It asks the Wikipedia, Wikidata and Commons APIs at most once a second, and waits and retries when they throttle it. Rerun it when artists are added, and review the list's diff in the PR. `pnpm test` checks that every listed artist is on a song and that every picture comes from Commons with an author and a licence.
