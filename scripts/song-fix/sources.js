/**
 * The lyrics sources (ADR 0008): where each site lists its song pages, and how a song page is
 * read into a title, its credited artists and its lyric lines. Only Sinhala lines are kept, so
 * chord lines, section labels and page furniture drop out; an empty line marks a section break.
 */

/**
 * @typedef {object} SourcePage
 * @property {string} url the song page
 * @property {string} site the site's key: `lw` or `ssb`
 * @property {string} title_en the page's Singlish title, or empty
 * @property {string} title_si the page's Sinhala title, or empty
 * @property {string[]} artists the artists the page credits, as the page writes them
 * @property {string[]} lines the Sinhala lyric lines; an empty string is a section break
 */

const SINHALA = /[\u0D80-\u0DFF]/u;

/** @param {string} text */
export function decodeEntities(text) {
	return text
		.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
		.replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
		.replace(/&nbsp;/g, ' ')
		.replace(/&quot;/g, '"')
		.replace(/&apos;|&#039;/g, "'")
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&amp;/g, '&');
}

/**
 * Splits a page title such as `Tharuka Niva – තාරුකා නිවා` into its Singlish and Sinhala parts.
 *
 * @param {string} title
 */
export function splitTitle(title) {
	const clean = decodeEntities(title).replace(/\s+/g, ' ').trim();
	const parts = clean.split(/\s+[–—-]\s+/u);
	const si = parts.filter((part) => SINHALA.test(part)).join(' ');
	const en = parts.filter((part) => !SINHALA.test(part)).join(' ');
	return { title_en: en.trim(), title_si: si.trim() };
}

/**
 * Keeps the Sinhala lines of a lyrics text, with one empty line where a section break was.
 *
 * @param {string} text plain text, one lyric line per line
 * @returns {string[]}
 */
export function sinhalaLines(text) {
	/** @type {string[]} */
	const out = [];
	let gap = false;
	for (const raw of text.split(/\r?\n/)) {
		const line = raw.replace(/\s+/g, ' ').trim();
		if (!SINHALA.test(line)) {
			if (line === '' || /^[\s|\-—()[\]/A-Za-z0-9#.:]+$/.test(line)) gap = gap || line === '';
			continue;
		}
		if (gap && out.length > 0) out.push('');
		gap = false;
		out.push(line);
	}
	return out;
}

/**
 * Reads a lankawebsites.com song page. The page has a `MusicComposition` JSON-LD block holding the
 * title, the credited artist and the lyrics.
 *
 * @param {string} url
 * @param {string} html
 * @returns {SourcePage | null}
 */
export function parseLankaWebsites(url, html) {
	for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
		/** @type {any} */
		let data;
		try {
			data = JSON.parse(match[1]);
		} catch {
			continue;
		}
		if (data?.['@type'] !== 'MusicComposition') continue;
		const composers = [data.composer].flat().filter(Boolean);
		// The JSON-LD lyrics are cut short; the page's lyrics block has them in full.
		const block = html.match(/<div class="lyrics-content[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1];
		const text = decodeEntities(
			(block ?? data.lyrics?.text ?? '').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')
		);
		// The page separates lines with a blank line; a section break is two or more blank lines.
		const lines = sinhalaLines(text.replace(/\r/g, '').replace(/\n\n(?!\n)/g, '\n'));
		return {
			url,
			site: 'lw',
			...splitTitle(data.name ?? ''),
			artists: composers.map((c) => String(c.name ?? '').trim()).filter(Boolean),
			lines
		};
	}
	return null;
}

/**
 * Reads a sinhalasongbook.com chord sheet: the title is the `entry-title` heading, the artist the
 * `artist-name` heading under the sheet, and the lyrics the Sinhala lines of the sheet's `<pre>`.
 *
 * @param {string} url
 * @param {string} html
 * @returns {SourcePage | null}
 */
export function parseSongBook(url, html) {
	const title = html.match(/<h1 class="entry-title">([\s\S]*?)<\/h1>/)?.[1];
	if (!title) return null;
	const body = html.slice(html.indexOf('<h1 class="entry-title">'));
	const sheets = [...body.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)].map((m) =>
		decodeEntities(m[1].replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ''))
	);
	const lines = sinhalaLines(sheets.join('\n\n'));
	const artistLine = body.match(/<h6 class="artist-name">([\s\S]*?)<\/h6>/)?.[1] ?? '';
	const categories = [...body.matchAll(/rel="category tag">([^<]*)<\/a>/g)].map((m) =>
		decodeEntities(m[1]).trim()
	);
	const artists = decodeEntities(artistLine.replace(/<[^>]+>/g, ''))
		.split('|')
		.map((part) => part.trim())
		.filter(Boolean);
	return {
		url,
		site: 'ssb',
		...splitTitle(title.replace(/<[^>]+>/g, '')),
		artists: artists.length > 0 ? artists : categories,
		lines
	};
}

export const SITES = {
	lw: {
		host: 'https://lankawebsites.com',
		sitemaps: async (/** @type {(url: string) => Promise<string>} */ get) => {
			const index = await get('https://lankawebsites.com/sitemap.xml');
			const maps = locs(index).filter((loc) => loc.includes('sitemap-songs.xml'));
			const pages = [];
			for (const map of maps) pages.push(...locs(await get(map)));
			return pages.filter((loc) => /\/lyrics\/[^/]+\/[^/]+$/.test(loc));
		},
		parse: parseLankaWebsites
	},
	ssb: {
		host: 'https://www.sinhalasongbook.com',
		sitemaps: async (/** @type {(url: string) => Promise<string>} */ get) => {
			const pages = [];
			for (const map of ['post-sitemap.xml', 'post-sitemap2.xml'])
				pages.push(...locs(await get(`https://www.sinhalasongbook.com/${map}`)));
			return pages.filter((loc) => loc !== 'https://www.sinhalasongbook.com/');
		},
		parse: parseSongBook
	}
};

/** @param {string} xml */
function locs(xml) {
	return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decodeEntities(m[1].trim()));
}
