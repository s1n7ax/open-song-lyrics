import { describe, expect, it } from 'vitest';
import { applyPlan, replaceWord } from './apply.js';

describe('replaceWord', () => {
	it('replaces the word where it stands alone, not inside another word', () => {
		expect(replaceWord('සද සදට සද', 'සද', 'සඳ')).toBe('සඳ සදට සඳ');
	});
});

const text = `[
  {
    "track_id": 1,
    "track_name_en": "Sada",
    "track_name_si": "සද",
    "artist_name_en": "A",
    "artist_name_si": "අ",
    "artists": [
      { "name_si": "අ", "name_en": "A" }
    ],
    "lyrics": [
      ["සද පායා //"],
      [
        "මල් පිපී",
        "සද පායා"
      ]
    ]
  },
  {
    "track_id": 2,
    "track_name_en": "Copy",
    "track_name_si": "සඳ",
    "artist_name_en": "A",
    "artist_name_si": "අ",
    "artists": [
      { "name_si": "අ", "name_en": "A" }
    ],
    "lyrics": [["සඳ පායා"]]
  },
  {
    "lyrics": [["වෙනත් ගීයක්"]],
    "track_id": 3,
    "track_name_si": "වෙනත්"
  }
]
`;

/**
 * @param {Partial<import('./plan.js').SongPlan>} fields
 * @returns {import('./plan.js').SongPlan}
 */
const plan = (fields) => ({
	index: 0,
	id: 'x',
	status: 'ok',
	sources: [],
	changes: [],
	left: [],
	...fields
});

describe('applyPlan', () => {
	it('removes copies, rewrites changed songs in place and leaves the rest as written', () => {
		const result = applyPlan(text, [
			plan({
				status: 'changed',
				changes: [
					{ what: 'word', line: 1, from: 'සද', to: 'සඳ', why: '', sources: [] },
					{ what: 'word', line: 3, from: 'සද', to: 'සඳ', why: '', sources: [] },
					{ what: 'title_si', from: 'සද', to: 'සඳ', why: '', sources: [] }
				]
			}),
			plan({ index: 1, status: 'removed', keptIn: 0 }),
			plan({ index: 2 })
		]);
		expect(result.text).toBe(
			text
				.replace('"track_name_si": "සද"', '"track_name_si": "සඳ"')
				.replace('["සද පායා //"]', '["සඳ පායා //"]')
				.replace('        "සද පායා"', '        "සඳ පායා"')
				.replace(/ {2}\{\n {4}"track_id": 2,[\s\S]*?\n {2}\},\n/u, '')
		);
	});

	it('writes lyrics taken from another copy, and an added line, in full', () => {
		const result = applyPlan(text, [
			plan({
				status: 'changed',
				lyricsFrom: 1,
				changes: [{ what: 'line', line: 1, from: '', to: 'අලුත් පේළිය', why: '', sources: [] }]
			}),
			plan({ index: 1, status: 'removed', keptIn: 0 }),
			plan({ index: 2 })
		]);
		expect(result.songs[0].lyrics).toEqual([['සඳ පායා', 'අලුත් පේළිය']]);
		expect(result.songs).toHaveLength(2);
	});

	it('refuses a plan that changes a song’s repeat marks', () => {
		expect(() =>
			applyPlan(text, [
				plan({
					status: 'changed',
					changes: [{ what: 'word', line: 1, from: 'පායා', to: 'පායා //', why: '', sources: [] }]
				}),
				plan({ index: 1 }),
				plan({ index: 2 })
			])
		).toThrow(/repeat marks/);
	});
});
