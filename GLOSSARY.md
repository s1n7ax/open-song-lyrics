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

**Credit**:
The whole line naming who sings a song, as written on it, such as `චන්ද්‍රලේකා පෙරේරා සමග රූකාන්ත ගුණතිලක`. It can name several artists.
_Avoid_: Artist name (for the whole line), artist field

**Duplicate**:
A song that is in the corpus more than once: same Sinhala title (ignoring spacing and punctuation), same artists, and lyrics of the same song. One copy stays and the others are removed.
_Avoid_: Copy (for the whole set), double, repeat

**Repeat mark**:
`//` at the end of a lyric line or section, meaning it is sung again. A section written out again instead counts as no extra lyrics.
_Avoid_: Repeat sign, chorus marker
