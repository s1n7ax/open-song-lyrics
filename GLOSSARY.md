# Open Song Lyrics

A searchable, offline collection of Sinhala song lyrics. These are the words the project uses for its songs and the people who sing them.

## Language

**Corpus**:
The song dataset the app downloads: `static/lyrics.json` in this repo, served by the app as `/lyrics.json` (ADR 0004). It started from `lyrics.json` in s1n7ax/sinhala-songs-corpus.
_Avoid_: Database, song list, dump

**Artist**:
A singer or an act credited on a song, with one Sinhala name and one English name.
_Avoid_: Singer (when an act is meant), performer, band

**Act**:
Singers who always perform together and count as one artist, such as Bathiya & Santhush.
_Avoid_: Duo, group, band

**Duet**:
A song credited to several artists who do not form an act. It is listed under each of them.
_Avoid_: Collaboration, feat. song

**Spelling variant**:
Another way of writing an artist's name. It is merged into the artist's one chosen spelling.
_Avoid_: Alias, alternate name

**Credit**:
The whole line naming who sings a song, as written on it, such as `චන්ද්‍රලේකා පෙරේරා සමග රූකාන්ත ගුණතිලක`. It can name several artists.
_Avoid_: Artist name (for the whole line), artist field

**Lyrics request**:
A user's ask to add a song that is missing from the corpus. It is a GitHub issue in the corpus repo carrying the `lyrics-request` label.
_Avoid_: Song request, missing song ticket, suggestion

**Singlish**:
Sinhala written in English letters, with no fixed spelling: `wisithuru` and `visithuru` are the same word.
_Avoid_: Romanized Sinhala, transliteration, English (when Singlish is meant)

**English title**:
A song's title as written in the corpus in Singlish (`track_name_en`). Often a shortened or different line from the Sinhala title.
_Avoid_: Title (when it is unclear which one), Latin title

**Sinhala title**:
A song's title in Sinhala script (`track_name_si`).
_Avoid_: Real title, original title

**Title results**:
Songs a search matches by their English title, Sinhala title or artist. Listed first.
_Avoid_: Main results, top results

**Lyrics results**:
Songs a search matches only by their lyrics. Listed in their own section below the title results.
_Avoid_: Full-text results, secondary results

**Duplicate**:
A song that is in the corpus more than once: same Sinhala title (ignoring spacing and punctuation), same artists, and lyrics of the same song. One copy stays and the others are removed.
_Avoid_: Copy (for the whole set), double, repeat

**Song card**:
The tile that stands for one song wherever songs are listed: its Sinhala title, English title, artists and a lyrics preview. Tapping it opens the song's lyrics.
_Avoid_: Song row, result item, tile

**Lyrics preview**:
The lyric lines a song card shows: the first 2 lines after any credit lines, or the matched line for a lyrics result.
_Avoid_: Snippet, excerpt, top lines

**Credit lines**:
Lines at the start of a song's lyrics that name its singer, composer or lyricist, such as `ගායනය: …`, `තනුව: …`, `ගී පද: …`. They are part of the lyrics but not sung.
_Avoid_: Credits (when the credit is meant), header lines

**Repeat mark**:
`//` at the end of a lyric line or section, meaning it is sung again. A section written out again instead counts as no extra lyrics.
_Avoid_: Repeat sign, chorus marker
