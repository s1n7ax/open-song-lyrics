/**
 * Writes the recordings the app ships, `src/lib/data/recordings.json`, from the reviewed matches in
 * `lists/matches.json`. See the README.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { toRecordings } from './recordings.js';

const matches = JSON.parse(readFileSync(new URL('./lists/matches.json', import.meta.url), 'utf8'));
const recordings = toRecordings(matches);
writeFileSync(
	new URL('../../src/lib/data/recordings.json', import.meta.url),
	JSON.stringify(recordings, null, '\t') + '\n'
);
console.log(`${Object.keys(recordings).length} recordings, from ${matches.length} songs searched`);
