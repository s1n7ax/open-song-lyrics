import { describe, expect, it } from 'vitest';
import { Cleaner, cleanCorpus, ListError, unusedEntries } from './cleanup.js';

/** @type {import('./cleanup.js').Lists} */
const lists = {
	artists: [
		{ si: 'අජිත් බණ්ඩාර', en: 'Ajith Bandara' },
		{ si: 'ශිහාන් මිහිරංග', en: 'Shihan Mihiranga' },
		{ si: 'බාචි සුසාන්', en: 'Bachi Susan' },
		{ si: 'භාතිය සහ සන්තුෂ්', en: 'Bathiya & Santhush', kind: 'act' },
		{ si: 'රන්ධීර්', en: 'Randhir', written: 'en' },
		{ si: 'තුෂාර ජෝශප්', en: 'Thushara Joseph' },
		{ si: 'සහරා ෆ්ලැෂ්', en: 'Sahara Flash' },
		{ si: 'Unknown', en: 'Unknown', kind: 'none' }
	],
	merges: {
		'භාචි සුසාන්': 'බාචි සුසාන්',
		'Bachi Susan': 'බාචි සුසාන්',
		'භාතිය සන්තුෂ්': 'භාතිය සහ සන්තුෂ්',
		'තුෂාර ජො සහරා ෆ්ලැෂ්': 'තුෂාර ජෝශප් සහ සහරා ෆ්ලැෂ්',
		unknown: 'Unknown'
	}
};

/**
 * A corpus file in the corpus's own layout.
 *
 * @param {[string, string | null][]} credits the Sinhala and English credit of each song
 */
function corpus(credits) {
	const songs = credits.map(([si, en], i) =>
		[
			'  {',
			`    "track_id": ${i + 1},`,
			`    "track_name_si": "ගීතය ${i + 1}",`,
			'    "album_name_en": "",',
			`    "artist_name_en": ${JSON.stringify(en)},`,
			`    "artist_name_si": ${JSON.stringify(si)},`,
			'    "artist_rating": null,',
			'    "lyrics": [["පේළිය", "artist_name_si"]]',
			'  }'
		].join('\n')
	);
	return `[\n${songs.join(',\n')}\n]\n`;
}

describe('Cleaner.clean', () => {
	const cleaner = new Cleaner(lists);

	it('merges a spelling variant into the chosen spelling, in both languages', () => {
		expect(cleaner.clean('භාචි සුසාන්')).toMatchObject({
			si: 'බාචි සුසාන්',
			en: 'Bachi Susan',
			artists: [{ name_si: 'බාචි සුසාන්', name_en: 'Bachi Susan' }]
		});
		expect(cleaner.clean('Bachi Susan').si).toBe('බාචි සුසාන්');
	});

	it('lists each singer of a duet, in either order', () => {
		const ajith = { name_si: 'අජිත් බණ්ඩාර', name_en: 'Ajith Bandara' };
		const shihan = { name_si: 'ශිහාන් මිහිරංග', name_en: 'Shihan Mihiranga' };
		expect(cleaner.clean('අජිත් බණ්ඩාර සහ ශිහාන් මිහිරංග')).toMatchObject({
			si: 'අජිත් බණ්ඩාර සහ ශිහාන් මිහිරංග',
			en: 'Ajith Bandara & Shihan Mihiranga',
			artists: [ajith, shihan]
		});
		expect(cleaner.clean('ශිහාන් මිහිරංග feat. අජිත් බණ්ඩාර')).toMatchObject({
			en: 'Shihan Mihiranga feat. Ajith Bandara',
			artists: [shihan, ajith]
		});
	});

	it('keeps an act whole, also when its variant is used', () => {
		const act = { name_si: 'භාතිය සහ සන්තුෂ්', name_en: 'Bathiya & Santhush' };
		expect(cleaner.clean('භාතිය සහ සන්තුෂ්').artists).toEqual([act]);
		expect(cleaner.clean('භාතිය සන්තුෂ්').artists).toEqual([act]);
		expect(cleaner.clean('භාතිය සහ සන්තුෂ් feat. රන්ධීර්')).toMatchObject({
			si: 'භාතිය සහ සන්තුෂ් feat. රන්ධීර්',
			en: 'Bathiya & Santhush feat. Randhir',
			artists: [act, { name_si: 'රන්ධීර්', name_en: 'Randhir' }]
		});
	});

	it('splits a variant that hides several artists', () => {
		expect(cleaner.clean('තුෂාර ජො සහරා ෆ්ලැෂ්')).toMatchObject({
			si: 'තුෂාර ජෝශප් සහ සහරා ෆ්ලැෂ්',
			en: 'Thushara Joseph & Sahara Flash'
		});
	});

	it('lists no artist for Unknown but keeps the credit', () => {
		expect(cleaner.clean('unknown')).toMatchObject({ si: 'Unknown', en: 'Unknown', artists: [] });
	});

	it('lists an artist once when the credit names them twice', () => {
		expect(cleaner.clean('රන්ධීර් feat. රන්ධීර්').artists).toHaveLength(1);
	});

	it('refuses a name that is not on the lists', () => {
		expect(() => cleaner.clean('අජිත් බණ්ඩාර සහ නොදන්නා කෙනෙක්')).toThrow(ListError);
	});
});

describe('Cleaner lists', () => {
	it.each([
		[
			'two artists share an English name',
			{
				artists: [
					{ si: 'අ', en: 'A' },
					{ si: 'ආ', en: 'A' }
				],
				merges: {}
			}
		],
		[
			'an artist is listed twice',
			{
				artists: [
					{ si: 'අ', en: 'A' },
					{ si: 'අ', en: 'B' }
				],
				merges: {}
			}
		],
		[
			'a variant is also a chosen spelling',
			{ artists: [{ si: 'අ', en: 'A' }], merges: { අ: 'අ' } }
		],
		['a merge points at no artist', { artists: [{ si: 'අ', en: 'A' }], merges: { ආ: 'ඇ' } }],
		['a name has double spaces', { artists: [{ si: 'අ  ආ', en: 'A' }], merges: {} }]
	])('refuses lists where %s', (_, broken) => {
		expect(() => new Cleaner(/** @type {import('./cleanup.js').Lists} */ (broken))).toThrow(
			ListError
		);
	});
});

describe('cleanCorpus', () => {
	const text = corpus([
		['භාචි සුසාන්', null],
		['අජිත් බණ්ඩාර සහ ශිහාන් මිහිරංග', 'Ajith Bandara & Shihan Mihiranga'],
		['Unknown', null]
	]);

	it('changes only the artist lines and adds an artists list', () => {
		const { text: cleaned } = cleanCorpus(text, lists);
		const before = text.split('\n');
		const after = cleaned.split('\n');
		const removed = before.filter((line) => !after.includes(line));
		expect(removed).toEqual([
			'    "artist_name_en": null,',
			'    "artist_name_si": "භාචි සුසාන්",',
			'    "artist_name_en": null,'
		]);
		expect(after.filter((line) => !before.includes(line))).toEqual([
			'    "artist_name_en": "Bachi Susan",',
			'    "artist_name_si": "බාචි සුසාන්",',
			'    "artists": [',
			'      { "name_si": "බාචි සුසාන්", "name_en": "Bachi Susan" }',
			'    ],',
			'    "artists": [',
			'      { "name_si": "අජිත් බණ්ඩාර", "name_en": "Ajith Bandara" },',
			'      { "name_si": "ශිහාන් මිහිරංග", "name_en": "Shihan Mihiranga" }',
			'    ],',
			'    "artist_name_en": "Unknown",',
			'    "artists": [],'
		]);
	});

	it('keeps every other field of every song', () => {
		const songs = JSON.parse(text);
		const cleaned = JSON.parse(cleanCorpus(text, lists).text);
		expect(cleaned.map((/** @type {object} */ song) => ({ ...song, artists: undefined }))).toEqual(
			songs.map((/** @type {object} */ song, /** @type {number} */ i) => ({
				...song,
				artist_name_si: cleaned[i].artist_name_si,
				artist_name_en: cleaned[i].artist_name_en,
				artists: undefined
			}))
		);
		expect(cleaned[1].artists).toEqual([
			{ name_si: 'අජිත් බණ්ඩාර', name_en: 'Ajith Bandara' },
			{ name_si: 'ශිහාන් මිහිරංග', name_en: 'Shihan Mihiranga' }
		]);
	});

	it('changes nothing when run on its own output', () => {
		const once = cleanCorpus(text, lists).text;
		expect(cleanCorpus(once, lists).text).toBe(once);
	});

	it('names every credit it cannot clean', () => {
		expect(() => cleanCorpus(corpus([['නොදන්නා කෙනෙක්', null]]), lists)).toThrow(/නොදන්නා කෙනෙක්/);
	});
});

describe('unusedEntries', () => {
	it('names the list entries no song used', () => {
		const { cleaned } = cleanCorpus(
			corpus([
				['භාචි සුසාන්', null],
				['Unknown', null]
			]),
			lists
		);
		expect(unusedEntries(lists, cleaned)).toEqual({
			merges: ['Bachi Susan', 'භාතිය සන්තුෂ්', 'තුෂාර ජො සහරා ෆ්ලැෂ්', 'unknown'],
			artists: [
				'අජිත් බණ්ඩාර',
				'ශිහාන් මිහිරංග',
				'භාතිය සහ සන්තුෂ්',
				'රන්ධීර්',
				'තුෂාර ජෝශප්',
				'සහරා ෆ්ලැෂ්'
			]
		});
	});
});
