import { describe, expect, it } from 'vitest';
import { PWA_WORKBOX_OPTIONS } from '../vite.config';

/**
 * Whether the editor's service worker would answer this navigation with the precached index.html. Workbox leaves a
 * navigation to the network when its pathname matches navigateFallbackDenylist, so this reads the same options the
 * PWA plugin is given.
 */
function servedByEditorFallback(pathname: string): boolean {
  return !PWA_WORKBOX_OPTIONS.navigateFallbackDenylist.some((pattern) => pattern.test(pathname));
}

describe('service worker navigation fallback', () => {
  it('does not answer the Design System page with the editor', () => {
    expect(servedByEditorFallback('/app/design.html')).toBe(false);
  });

  it('still answers editor navigations with the fallback', () => {
    expect(servedByEditorFallback('/app/')).toBe(true);
    expect(servedByEditorFallback('/app/index.html')).toBe(true);
  });
});
