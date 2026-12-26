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

**Artist picture**:
A freely licensed photo of an artist (for an act, of the act) from Wikimedia Commons, shown next to the artist's name. An artist without one shows their initials instead.
_Avoid_: Avatar, profile photo, image (when the artist's photo is meant)

**Picture attribution**:
The author and licence of an artist picture, with a link to its source page, as the licence requires.
_Avoid_: Credit, photo credit (a credit is who sings a song)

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
A song that is in the corpus more than once: the same lyrics, even when one copy's title is mistyped or shortened, or a copy credits a cover singer. One copy stays and the others are removed.
_Avoid_: Copy (for the whole set), double, repeat

**Original singer**:
The artist, or for a duet all the artists, who first sang a song. The corpus keeps a song only under its original singer.
_Avoid_: Real singer, first artist

**Cover**:
A copy of a song credited to an artist other than its original singer. It counts as a duplicate.
_Avoid_: Version, remake, cover song (for the original)

**Lyrics source**:
A web page with a song's lyrics that a correction to the corpus is checked against. It is a reference: our text is fixed, not replaced.
_Avoid_: Original lyrics, correct lyrics, scraped lyrics

**Song card**:
The tile that stands for one song wherever songs are listed: its Sinhala title, English title, artists with their artist pictures (or initials), a lyrics preview, and its play button. Tapping it opens the song's lyrics.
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

**Song search**:
The home screen: one box that finds songs by title, artist or lyrics.
_Avoid_: Search page, main page

**Artist search**:
The screen listing every artist, narrowed by a name filter, from which an artist's songs open.
_Avoid_: Artist page (for the list), artists menu

**Search switch**:
The control at the top of the main screen that flips between song search, artist search and the playlists in one tap, carrying the typed text between the two searches.
_Avoid_: Tabs, mode toggle

**Playlist**:
A user's own named, ordered list of songs, kept on their device. It lists songs to open or play one at a time; it does not play them in a row.
_Avoid_: Set list, collection, saved songs (for a named list)

**Favorites**:
The built-in playlist every user has, which a song joins in one tap from its lyrics. It cannot be renamed or deleted.
_Avoid_: Liked songs, starred, bookmarks

**Playlist file**:
The file a user exports their playlists to, and imports again to restore them or move them to another device.
_Avoid_: Backup (for the file), export (for the file)

**Unavailable song**:
A song saved in a playlist that the downloaded corpus no longer has: no song in it has the same Sinhala title and artists. It stays in the playlist, marked "no longer available", until the user removes it.
_Avoid_: Missing song (that is a lyrics request), deleted song

**Recording**:
The YouTube video of a song, sung by its credited artists, that the app plays. Karaoke and other singers' versions are not recordings of the song.
_Avoid_: Track, audio, video (when the song's recording is meant)

**Player**:
The part of the screen that plays one recording: the YouTube video with the app's controls on top.
_Avoid_: Media bar, audio player, mini player
