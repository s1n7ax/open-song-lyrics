/**
 * Text helpers for comparing songs: the title key, Sinhala spelling folding and word splitting.
 */

/** Zero-width joiner and non-joiner, used inside Sinhala conjuncts and written inconsistently. */
const JOINERS = /[‌‍]/gu;

/**
 * Turns a Sinhala title into the key duplicates share: titles that differ only in spacing,
 * punctuation, symbols or joiner characters get the same key.
 *
 * @param {string} title the song's `track_name_si`
 */
export function titleKey(title) {
	return title
		.normalize('NFC')
		.replace(JOINERS, '')
		.replace(/[\s\p{P}\p{S}]/gu, '')
		.toLowerCase();
}

/**
 * Sinhala letters a transcriber often writes in place of each other, mapped to one of them:
 * ණ/න, ළ/ල, aspirated and unaspirated consonants, ශ/ෂ/ස, prenasalized and plain consonants,
 * and long and short vowels (both the letters and the vowel signs).
 */
const FOLD = new Map(
	Object.entries({
		ණ: 'න',
		ළ: 'ල',
		ඛ: 'ක',
		ඝ: 'ග',
		ඟ: 'ග',
		ඡ: 'ච',
		ඣ: 'ජ',
		ඨ: 'ට',
		ඪ: 'ඩ',
		ඬ: 'ඩ',
		ථ: 'ත',
		ධ: 'ද',
		ඳ: 'ද',
		ඵ: 'ප',
		භ: 'බ',
		ඹ: 'බ',
		ශ: 'ස',
		ෂ: 'ස',
		ආ: 'අ',
		ඈ: 'ඇ',
		ඊ: 'ඉ',
		ඌ: 'උ',
		ඒ: 'එ',
		ඓ: 'එ',
		ඕ: 'ඔ',
		ඖ: 'ඔ',
		'ෑ': 'ැ', // ෑ → ැ
		'ී': 'ි', // ී → ි
		'ූ': 'ු', // ූ → ු
		'ේ': 'ෙ', // ේ → ෙ
		'ෛ': 'ෙ', // ෛ → ෙ
		'ෝ': 'ො', // ෝ → ො
		'ෞ': 'ො', // ෞ → ො
		'ෲ': 'ෘ', // ෲ → ෘ
		'්': '' // the virama (hal kirīma)
	})
);

/**
 * Folds the spelling of a piece of Sinhala text, so two transcriptions of the same word compare
 * equal. Latin letters are lower-cased.
 *
 * @param {string} text
 */
export function fold(text) {
	let out = '';
	for (const char of text.normalize('NFC').replace(JOINERS, '').toLowerCase())
		out += FOLD.get(char) ?? char;
	return out;
}

/**
 * Splits text into its folded words, keeping repeats and order.
 *
 * @param {string} text
 * @returns {string[]}
 */
export function words(text) {
	return fold(text).match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

/**
 * The distinct folded words of a song's lyrics. Each word counts once, so a verse written out
 * again instead of marked with `//` adds nothing.
 *
 * @param {string[][]} lyrics the song's `lyrics`: sections of lines
 * @returns {Set<string>}
 */
export function lyricWords(lyrics) {
	return new Set(lyrics.flat().flatMap(words));
}
