# Recordings

Which YouTube video plays each song. [`lists/matches.json`](lists/matches.json) has one line per song that was searched for: the song's Sinhala title and artists, the video chosen for it, and the title and channel the video had, so a reviewer can check the match. `"video": null` means the song was searched for and no video was a clear match.

`pnpm songs:recordings` writes the app's list from it, [`src/lib/data/recordings.json`](../../src/lib/data/recordings.json). A song without a recording shows a "Find on YouTube" link in the app.

## How the videos were chosen

An agent searched the web for each song's title and artists, and asked YouTube's public [oEmbed](https://oembed.com/) address for the title and channel of every video found. YouTube's own pages are not scraped: its terms forbid it. A video is a match only when:

- its title names the song, in Sinhala or Singlish. Many songs in the app are named after their first line, so a video may use the song's usual title instead, when the lyrics hold it;
- its title or channel names an artist the song is credited to;
- it is not karaoke, a cover, a remix, a lesson, a talent show, or a collection of many songs.

The artist's own channel (`… - Topic`) and videos naming all of a duet's artists come first. A doubtful video counts as no match. A video that names only the songwriter, the composer or the uploader counts as no match, even when its description names the singer. A song without a credited artist was searched for too, but is always `null`, because no video can be checked against its singer. Songs that share a title and artists are left out, because the app cannot tell them apart (ADR 0006).

Nobody listened to the videos, so a wrong one can have slipped through.

## Fixing a recording

Change the song's `video` (the 11 characters after `watch?v=`), `video_title` and `channel` in `lists/matches.json`, or set `video` to `null` and leave the other two out. Then run `pnpm songs:recordings` and `pnpm test`, which checks that every recording belongs to exactly one song.
