import { GALLERY_FORM_URL } from './links';

export interface GalleryFormMeta {
  /** Drawing name, passed as a hidden field to the Tally form. */
  name: string;
  /** Drawing dimensions, e.g. `32×32`, passed as a hidden field to the Tally form. */
  size: string;
}

function buildUrl(baseUrl: string, kind: 'embed' | 'page', meta?: GalleryFormMeta): string | null {
  const trimmed = baseUrl.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

  if (kind === 'embed' && url.hostname === 'tally.so' && url.pathname.startsWith('/r/')) {
    url.pathname = `/embed/${url.pathname.slice('/r/'.length)}`;
  } else if (kind === 'page' && url.hostname === 'tally.so' && url.pathname.startsWith('/embed/')) {
    url.pathname = `/r/${url.pathname.slice('/embed/'.length)}`;
  }

  if (kind === 'embed') {
    url.searchParams.set('alignLeft', '1');
    url.searchParams.set('hideTitle', '1');
    url.searchParams.set('transparentBackground', '1');
    url.searchParams.set('dynamicHeight', '1');
  }

  if (meta) {
    url.searchParams.set('name', meta.name);
    url.searchParams.set('size', meta.size);
  }

  return url.toString();
}

/** Tally iframe embed URL with hidden fields for the drawing's name and size. */
export function galleryFormEmbedUrl(meta?: GalleryFormMeta, baseUrl = GALLERY_FORM_URL): string | null {
  return buildUrl(baseUrl, 'embed', meta);
}

/** Direct Tally form URL (for opening in a new tab), with the same hidden fields. */
export function galleryFormPageUrl(meta?: GalleryFormMeta, baseUrl = GALLERY_FORM_URL): string | null {
  return buildUrl(baseUrl, 'page', meta);
}
