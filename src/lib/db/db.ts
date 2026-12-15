import { openDB } from 'idb';

export const DB_NAME = 'open_lyrics';
export const DB_VERSION = 2;
export const FILE_TABLE = 'song_json';
export const PLAYLIST_TABLE = 'playlists';

export const db = async () => {
	return openDB(DB_NAME, DB_VERSION, {
		upgrade(db, oldVersion) {
			if (oldVersion < 1) {
				const store = db.createObjectStore(FILE_TABLE, { keyPath: 'id', autoIncrement: true });
				store.createIndex('id', 'id');
			}
			if (oldVersion < 2) {
				db.createObjectStore(PLAYLIST_TABLE, { keyPath: 'id' });
			}
		}
	});
};
