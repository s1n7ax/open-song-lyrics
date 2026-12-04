/**
 * Splitting and joining of artist credits such as `අජිත් බණ්ඩාර සහ ශිහාන් මිහිරංග`.
 *
 * A credit is a list of names with a separator between each pair. Each separator belongs to
 * one of a few kinds (and, with, feat., comma, slash, x); joining writes each kind in one
 * fixed form, so a joined credit splits back into the same names and kinds.
 */

/** @typedef {'and' | 'with' | 'feat' | 'comma' | 'slash' | 'x'} SeparatorKind */

/**
 * @typedef {object} Credit
 * @property {string[]} names the names in the credit, in order
 * @property {SeparatorKind[]} separators the separator between `names[i]` and `names[i + 1]`
 */

/** How each separator kind is written in a Sinhala and in an English credit. */
export const SEPARATOR_TEXT = {
	and: { si: ' සහ ', en: ' & ' },
	with: { si: ' සමග ', en: ' with ' },
	feat: { si: ' feat. ', en: ' feat. ' },
	comma: { si: ', ', en: ', ' },
	slash: { si: ' / ', en: ' / ' },
	x: { si: ' x ', en: ' x ' }
};

/**
 * Words split a credit only when they stand alone between spaces: `සහ` as a substring is part
 * of names such as `සහනේ` and `සහබන්දු`. `ෆ්ට්.` is `ft.` written in Sinhala letters.
 */
const SEPARATOR_PATTERN =
	/(\s*[&,/]\s*|\s+(?:සහ|හා|and|සමග|සමඟ|with|feat\.?|ft\.?:?|ෆ්ට්\.?|x)\s+)/iu;

/**
 * @param {string} text a separator as it appears in a credit
 * @returns {SeparatorKind}
 */
function separatorKind(text) {
	const word = text.trim().toLowerCase();
	if (word === '&' || word === 'සහ' || word === 'හා' || word === 'and') return 'and';
	if (word === 'සමග' || word === 'සමඟ' || word === 'with') return 'with';
	if (word === ',') return 'comma';
	if (word === '/') return 'slash';
	if (word === 'x') return 'x';
	return 'feat';
}

/**
 * Writes a name in one canonical form: Unicode NFC (some names spell `ො` as `ෙ` + `ා`), trimmed,
 * with each run of whitespace inside it collapsed to one space.
 *
 * @param {string} name
 */
export function normalizeName(name) {
	return name.normalize('NFC').trim().replace(/\s+/gu, ' ');
}

/**
 * Splits a credit into its names.
 *
 * @param {string} credit the credit text, e.g. `අමල් feat. සමිත සහ ශානිකා මදුමාලි`
 * @param {Iterable<string>} unsplittable names that contain a separator but name one artist,
 *   such as the act `භාතිය සහ සන්තුෂ්`; they are kept whole
 * @returns {Credit}
 */
export function splitCredit(credit, unsplittable = []) {
	let text = normalizeName(credit);
	/** @type {string[]} */
	const kept = [];
	const whole = [...new Set(unsplittable)]
		.map(normalizeName)
		.filter((name) => name !== '')
		.sort((a, b) => b.length - a.length);
	for (const name of whole) {
		if (!text.includes(name)) continue;
		kept.push(name);
		text = text.split(name).join(`\uE000${kept.length - 1}\uE001`);
	}
	const restore = (/** @type {string} */ part) =>
		part.replace(/\uE000(\d+)\uE001/gu, (_, index) => kept[Number(index)]);

	const pieces = text.split(SEPARATOR_PATTERN);
	/** @type {string[]} */
	const names = [];
	/** @type {SeparatorKind[]} */
	const separators = [];
	for (let i = 0; i < pieces.length; i += 2) {
		const name = normalizeName(restore(pieces[i]));
		if (name === '') continue;
		if (names.length > 0) separators.push(separatorKind(pieces[i - 1]));
		names.push(name);
	}
	return { names, separators };
}

/**
 * Writes a credit back as text.
 *
 * @param {string[]} names
 * @param {SeparatorKind[]} separators
 * @param {'si' | 'en'} language which spelling of the separators to use
 */
export function joinCredit(names, separators, language) {
	return names
		.map((name, i) => (i === 0 ? name : SEPARATOR_TEXT[separators[i - 1]][language] + name))
		.join('');
}
