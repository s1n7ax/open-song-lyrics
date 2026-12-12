/**
 * Whether an address is a Wikimedia Commons file or thumbnail, where artist pictures load from.
 * The service worker keeps these for offline use.
 */
export const isCommonsFile = (url: URL) =>
	url.protocol === 'https:' &&
	(url.hostname === 'upload.wikimedia.org' || url.hostname === 'thumb.wikimedia.org') &&
	url.pathname.startsWith('/wikipedia/commons/');
