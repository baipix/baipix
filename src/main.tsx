import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { getLocale, matchBrowserLocale, setLocale } from './i18n';
import { isEmbedMode, parseEmbedOptions } from './io/shareLink';
import type { StorageAdapter } from './storage/workspace';
import './ui/styles/tokens.css';
import '@fontsource-variable/inter';

const root = createRoot(document.getElementById('root')!);

function browserLanguages(): string[] {
  if (typeof navigator === 'undefined') return [];

  const { languages, language } = navigator;
  // Return a copy so the original array isn't exposed
  if (languages?.length) return [...languages];

  // Fallback: the single primary language, if there is one
  return language ? [language] : [];
}

/**
 * Mounts a lightweight read-only viewer without loading the editor.
 */
async function mountEmbed(): Promise<void> {
  document.documentElement.classList.add('embed-mode');

  const options = parseEmbedOptions(location.search);
  if (options.theme) {
    document.documentElement.dataset.theme = options.theme;
  }

  const detected = matchBrowserLocale(browserLanguages());
  if (detected) setLocale(detected, 'auto');
  document.documentElement.lang = getLocale();

  const [{ EmbedViewer }] = await Promise.all([
    import('./ui/embed/EmbedViewer'),
    import('./ui/styles/embed.css'),
  ]);

  root.render(
    <StrictMode>
      <EmbedViewer />
    </StrictMode>,
  );
}

/**
 * Loads the editor and its dependencies only when embed mode is inactive.
 */
async function mountEditor(): Promise<void> {
  const [
    { installAgentApi },
    { Editor },
    { IndexedDbStorage },
    { App, editorLabels },
    { referenceColorAt },
    { initTheme },
    { openScreenshotScene, prepareScreenshot, screenshotTheme },
  ] = await Promise.all([
    import('./agent/install'),
    import('./engine/editor'),
    import('./storage/indexedDb'),
    import('./ui/App'),
    import('./ui/referenceColors'),
    import('./ui/theme'),
    import('./ui/screenshotMode'),
    import('./ui/styles/app.css'),
  ]);

  /** Storage falls back to memory only when IndexedDB is unavailable (private mode, sandboxed iframes). */
  const memoryStorage: StorageAdapter = { load: async () => null, save: async () => {} };
  let storage: StorageAdapter = memoryStorage;
  // The screenshots (dev only) never read or write the saved files.
  const shot = screenshotTheme();

  try {
    if (typeof indexedDB !== 'undefined' && !shot) storage = new IndexedDbStorage();
  } catch {
    storage = memoryStorage;
  }

  if (shot) prepareScreenshot(shot);

  document.documentElement.lang = getLocale();
  initTheme();
  const editor = new Editor(editorLabels());
  // The eyedropper reads the reference image too, decoded here.
  editor.setReferenceSampler(referenceColorAt);
  // Agents draw through the same editor: window.baipix (see src/agent/api.ts).
  installAgentApi(editor);

  root.render(
    <StrictMode>
      <App editor={editor} storage={storage} />
    </StrictMode>,
  );

  // After the app has loaded its (empty) workspace.
  if (shot) setTimeout(() => void openScreenshotScene(editor), 300);
}

void (isEmbedMode(location.search) ? mountEmbed() : mountEditor());
