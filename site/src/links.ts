/** The editor is deployed next to the site, under /app/ (relative to the site's base path). */
export const APP_URL = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}app/`;
/** The design system page, built with the editor: tokens, components, and the logo to download. */
export const DESIGN_URL = `${APP_URL}design.html`;
export const REPO_URL = 'https://github.com/baipix/baipix';
export const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;
/** Baipix on Wikidata, for search engines and AI tools to tie the site, the repo and the item together. */
export const WIKIDATA_URL = 'https://www.wikidata.org/wiki/Q142070866';
/** Baipix on Bluesky, as @baipix.app. */
export const BLUESKY_URL = 'https://bsky.app/profile/baipix.app';
/** Baipix on X, as @baipixapp. */
export const X_URL = 'https://x.com/baipixapp';
/** The Baipix channel on YouTube, @baipixapp. */
export const YOUTUBE_URL = 'https://www.youtube.com/@baipixapp';
/** Tally form for submitting a drawing to the community gallery (e.g. https://tally.so/r/<id>). */
export const GALLERY_FORM_URL = 'https://tally.so/r/OQLAba';
