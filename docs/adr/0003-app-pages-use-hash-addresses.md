# App pages use hash addresses on the home page

The site is a single `index.html` on GitHub Pages: the build prerenders nothing, and GitHub Pages answers any other path with its own 404 page. A path address such as `/artists/` would work while clicking around but fail when reloaded, bookmarked or shared, and the service worker only has the home page cached for offline use. So the artist list and each artist live on the home page behind a hash (`/#artists`, `/#artist=<Sinhala name>`), like the existing `#download` screen.

## Considered Options

- **Real routes (`/artists/`, `/artists/<name>/`), prerendered or with a `404.html` fallback.** Rejected: one page per artist would need prerendering every name from data the build does not have, and a 404 fallback still answers with a 404 status and needs the service worker to serve the shell for unknown paths offline.

## Consequences

- Shared artist links are hash links. Moving to path addresses later breaks every link already shared.
