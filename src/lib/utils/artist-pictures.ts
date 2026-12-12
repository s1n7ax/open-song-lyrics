import list from '$lib/data/artist-pictures.json';

/**
 * An artist picture and its picture attribution, from the reviewed list written by
 * `scripts/artist-pictures` (see its README).
 */
export interface ArtistPicture {
	name_si: string;
	name_en: string;
	/** The Wikipedia article the picture was found on. */
	page: string;
	/** A ~120 px wide thumbnail, for the artist list and the lyrics view. */
	small: string;
	/** A ~330 px wide thumbnail, for the artist page. */
	large: string;
	author: string;
	licence: string;
	/** The picture's Wikimedia Commons file page. */
	source: string;
}

const pictures = new Map<string, ArtistPicture>(list.map((picture) => [picture.name_si, picture]));

/** The artist's picture, by Sinhala name, or undefined when the artist has none. */
export const pictureFor = (nameSi: string): ArtistPicture | undefined => pictures.get(nameSi);

/**
 * Up to two initials for an artist's placeholder, from the English name (`Bathiya & Santhush` →
 * `BS`), or the first Sinhala letter when the English name has no letters.
 */
export const initials = (nameEn: string, nameSi: string): string => {
	const words = nameEn.match(/\p{L}+/gu) ?? [];
	const letters = words.map((word) => word[0].toUpperCase());
	if (letters.length > 0) {
		return letters.length > 1 ? letters[0] + letters[letters.length - 1] : letters[0];
	}
	return [...nameSi.trim()][0] ?? '?';
};
