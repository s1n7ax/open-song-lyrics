# Open Song Lyrics

A searchable, offline collection of Sinhala song lyrics. These are the words the project uses for its songs and the people who sing them.

## Language

**Corpus**:
The song dataset the app downloads: `lyrics.json` in s1n7ax/sinhala-songs-corpus.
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

**Lyrics request**:
A user's ask to add a song that is missing from the corpus. It is a GitHub issue in the corpus repo carrying the `lyrics-request` label.
_Avoid_: Song request, missing song ticket, suggestion
