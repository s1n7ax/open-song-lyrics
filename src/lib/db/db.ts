import { openDB, type IDBPDatabase } from 'idb';

export const DB_NAME = 'open_lyrics';
/** 2 added the playlists store. */
export const DB_VERSION = 2;
export const FILE_TABLE = 'song_json';
export const PLAYLIST_TABLE = 'playlists';

let connection: Promise<IDBPDatabase> | null = null;

/** The app's database, opened once and shared. */
export const db = () => {
	connection ??= openDB(DB_NAME, DB_VERSION, {
		upgrade(db, oldVersion) {
			if (oldVersion < 1) {
				const store = db.createObjectStore(FILE_TABLE, { keyPath: 'id', autoIncrement: true });
				store.createIndex('id', 'id');
			}
			if (oldVersion < 2) {
				// Its own store, so Refresh Songs (which clears the songs store) never touches it.
				db.createObjectStore(PLAYLIST_TABLE, { keyPath: 'id' });
			}
		},
		// A newer version of the app is opening the database in another tab: step aside for it.
		blocking(_currentVersion, _blockedVersion, event) {
			(event.target as IDBDatabase).close();
			connection = null;
		},
		terminated() {
			connection = null;
		}
	}).catch((error) => {
		connection = null;
		throw error;
	});
	return connection;
};
