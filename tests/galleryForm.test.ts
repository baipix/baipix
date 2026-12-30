import { describe, expect, it } from 'vitest';
import { galleryFormEmbedUrl, galleryFormPageUrl } from '../src/ui/galleryForm';

describe('galleryForm URL helpers', () => {
  it('returns null when the base URL is empty or invalid', () => {
    expect(galleryFormEmbedUrl({ name: 'Knight', size: '16×16' }, '')).toBeNull();
    expect(galleryFormEmbedUrl({ name: 'Knight', size: '16×16' }, '   ')).toBeNull();
    expect(galleryFormPageUrl({ name: 'Knight', size: '16×16' }, 'not a url')).toBeNull();
    expect(galleryFormEmbedUrl({ name: 'Knight', size: '16×16' }, 'javascript:alert(1)')).toBeNull();
  });

  it('builds a Tally embed URL with hidden fields from a share URL', () => {
    const result = galleryFormEmbedUrl({ name: 'Сонце та море', size: '32×32' }, 'https://tally.so/r/abc123');
    expect(result).not.toBeNull();
    const url = new URL(result!);
    expect(url.origin).toBe('https://tally.so');
    expect(url.pathname).toBe('/embed/abc123');
    expect(url.searchParams.get('alignLeft')).toBe('1');
    expect(url.searchParams.get('hideTitle')).toBe('1');
    expect(url.searchParams.get('transparentBackground')).toBe('1');
    expect(url.searchParams.get('dynamicHeight')).toBe('1');
    expect(url.searchParams.get('name')).toBe('Сонце та море');
    expect(url.searchParams.get('size')).toBe('32×32');
  });

  it('builds a direct Tally page URL from an embed URL', () => {
    const result = galleryFormPageUrl({ name: 'Knight', size: '16×16' }, 'https://tally.so/embed/abc123');
    expect(result).not.toBeNull();
    const url = new URL(result!);
    expect(url.pathname).toBe('/r/abc123');
    expect(url.searchParams.get('name')).toBe('Knight');
    expect(url.searchParams.get('size')).toBe('16×16');
    expect(url.searchParams.get('hideTitle')).toBeNull();
  });
});
