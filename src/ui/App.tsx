import { CODE_LANGUAGES, type CodeLanguage } from '../engine/export/code';
import { openFromUrl } from './openFromUrl';
import { useEffect, useMemo, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { isBoard } from '../engine/document';
import type { Editor } from '../engine/editor';
import { ONION } from '../engine/frames';
import { resolveLocaleSelection, setLocale, subscribeLocale, t, tPlain, useT } from '../i18n';
import { importLegacyWorkspace } from '../io/legacy';
import { isVersionError } from '../storage/indexedDb';
import type { StorageAdapter } from '../storage/workspace';
import { ActionsContext } from './ActionsContext';
import { createActions, EXPORT_FORMATS, type ExportFormat } from './actions';
import { TabletBar } from './components/TabletBar';
import { CanvasView } from './components/CanvasView';
import { ColorPicker } from './components/ColorPicker';
import { CommandPalette } from './components/CommandPalette';
import { startTourOnce, Tour } from './components/Tour';
import { FloatingPreview } from './components/FloatingPreview';
import { ColorAdjustPanel } from './components/ColorAdjustPanel';
import { Coordinates } from './components/Coordinates';
import { MenuBar } from './components/MenuBar';
import { MenuHost } from './components/Menu';
import { MobileBar } from './components/MobileBar';
import { MobileSheets } from './components/MobileSheets';
import { MobileToolbar } from './components/MobileToolbar';
import { PaletteStrip } from './components/PaletteStrip';
import { PanelResizer } from './components/PanelResizer';
import { Timeline } from './components/Timeline';
import { ToolOptionsBar } from './components/ToolOptionsBar';
import { Toasts } from './components/Toasts';
import { Toolbar } from './components/Toolbar';
import { Tooltips } from './components/Tooltips';
import { Dialogs } from './dialogs/Dialogs';
import { EditorContext } from './EditorContext';
import { refreshTrash, StorageContext } from './StorageContext';
import { CHANGELOG_URL } from './links';
import { useAutosave } from './hooks/useAutosave';
import { useMediaQuery } from './hooks/useMediaQuery';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useNotices } from './hooks/useNotices';
import { useShiftArrowSteps } from './hooks/useShiftArrowSteps';
import { PwaLifecycle } from './pwa';
import { leaveHome, showEmptyHome } from './home';
import { HomeScreen } from './panels/HomeScreen';
import { LeftPanel } from './panels/LeftPanel';
import { RightPanel } from './panels/RightPanel';
import { PANEL_LIMITS, PNG_EXPORT_SIZES, toast, uiStore, type PreviewWindow, type UiState } from './uiStore';
import { PHONE_QUERY, TABLET_QUERY } from './layout';

// Default names are persisted in the drawing, so they must never carry bidi
// isolates — tPlain keeps the interpolated values clean.
const editorLabels = () => ({
  layer: (n: number) => tPlain('default.layer', { n }),
  copyOf: (name: string) => tPlain('default.copyOf', { name }),
  untitled: (n: number) => (n > 1 ? tPlain('default.untitledN', { n }) : tPlain('default.untitled')),
  pasted: tPlain('default.pasted'),
  brush: (n: number) => tPlain('default.brush', { n }),
  palette: (n: number) => tPlain('default.myPalette', { n }),
  group: (n: number) => tPlain('default.group', { n }),
  board: (n: number) => tPlain('default.board', { n }),
});

/** The saved preview window, checked field by field (older saves don't have it). */
function readPreview(p: Partial<PreviewWindow>): PreviewWindow {
  const d = uiStore.get().preview;
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const opt = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return {
    open: p.open !== false,
    collapsed: p.collapsed === true,
    x: opt(p.x),
    y: opt(p.y),
    w: Math.max(140, num(p.w, d.w)),
    h: Math.max(100, num(p.h, d.h)),
    zoom: opt(p.zoom),
  };
}

/** A tile side from a save: 1 to 512 pixels, 16 when missing. */
const tileSide = (n: unknown): number =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(512, Math.max(1, Math.round(n))) : 16;

/** Layers on a row of the sprite sheet, from a save: a whole number from 1, all of them when missing. */
const sheetColumns = (n: unknown): number | null =>
  typeof n === 'number' && Number.isFinite(n) && n >= 1 ? Math.round(n) : null;

/** The onion skin from a save: off, one frame each side at 40%, not looping, when missing. */
function onionSkin(o: unknown): UiState['onion'] {
  const v = (o ?? {}) as Partial<UiState['onion']>;
  const count = (n: unknown) =>
    typeof n === 'number' && Number.isFinite(n) ? Math.min(ONION.max, Math.max(0, Math.round(n))) : 1;
  const opacity =
    typeof v.opacity === 'number' && Number.isFinite(v.opacity)
      ? Math.min(1, Math.max(0.05, v.opacity))
      : 0.4;
  return { on: !!v.on, before: count(v.before), after: count(v.after), opacity, loop: !!v.loop };
}

/** Restores the saved workspace (or imports the prototype's drawings) before enabling autosave. */
function useRestore(
  editor: Editor,
  storage: StorageAdapter,
): { ready: boolean; pwaReady: boolean; dbOutdated: boolean } {
  const [ready, setReady] = useState(false);
  const [pwaReady, setPwaReady] = useState(false);
  const [dbOutdated, setDbOutdated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let localeResolved = false;
    let showLanguageNotice = false;

    const languages =
      typeof navigator === 'undefined'
        ? []
        : navigator.languages?.length
          ? [...navigator.languages]
          : navigator.language
            ? [navigator.language]
            : [];

    const applyLocaleSelection = (savedLocale?: unknown, savedPreference?: unknown) => {
      const selection = resolveLocaleSelection(savedLocale, savedPreference, languages);

      setLocale(selection.locale, selection.preference);
      editor.setLabels(editorLabels());

      localeResolved = true;
      showLanguageNotice = selection.notify;
    };

    (async () => {
      let firstRun = true;

      try {
        const saved = await storage.load();
        if (cancelled) return;

        if (saved) {
          firstRun = false;
          const ui = saved.ui as Partial<UiState> & {
            locale?: unknown;
            localePreference?: unknown;
          };

          applyLocaleSelection(ui.locale, ui.localePreference);
          const widths = ui.panelWidths;

          const savedPngSizes = Array.isArray(ui.exportPngSizes) ? ui.exportPngSizes : [];
          // Keep only supported sizes, in their standard order
          const restoredPngSizes = PNG_EXPORT_SIZES.filter((size) => savedPngSizes.includes(size));

          uiStore.set({
            exportFormat: EXPORT_FORMATS.includes(ui.exportFormat as ExportFormat)
              ? (ui.exportFormat as ExportFormat)
              : 'png',
            exportPngMultipleSizes: ui.exportPngMultipleSizes === true,
            exportPngSizes: restoredPngSizes.length ? restoredPngSizes : [...PNG_EXPORT_SIZES],
            exportCode: CODE_LANGUAGES.includes(ui.exportCode as CodeLanguage)
              ? (ui.exportCode as CodeLanguage)
              : 'react',
            exportActiveLayer: !!ui.exportActiveLayer,
            layersFolded: !!ui.layersFolded,
            timeline: !!ui.timeline,
            onion: onionSkin(ui.onion),
            homeSort: ui.homeSort === 'name' ? 'name' : 'modified',
            homeOrder: ui.homeOrder === 'asc' ? 'asc' : 'desc',
            homeView: ui.homeView === 'list' ? 'list' : 'grid',
            exportTileWidth: tileSide(ui.exportTileWidth),
            exportTileHeight: tileSide(ui.exportTileHeight),
            exportTileDrop: ui.exportTileDrop !== false,
            exportSheetColumns: sheetColumns(ui.exportSheetColumns),
            collapsed: Array.isArray(ui.collapsed) ? ui.collapsed.filter((x) => typeof x === 'string') : [],
            exportBackground: ui.exportBackground !== false,
            hiddenPalettes: Array.isArray(ui.hiddenPalettes)
              ? ui.hiddenPalettes.filter((x) => typeof x === 'string')
              : [],
            ...(ui.preview && typeof ui.preview === 'object' && { preview: readPreview(ui.preview) }),
            ...(widths && {
              panelWidths: {
                left: Math.min(Math.max(widths.left, PANEL_LIMITS.left.min), PANEL_LIMITS.left.max),
                right: Math.min(Math.max(widths.right, PANEL_LIMITS.right.min), PANEL_LIMITS.right.max),
              },
            }),
          });
          editor.setPreferences(saved.preferences);
          editor.loadDocuments(saved.documents, saved.activeId);
          // Left on the files screen: back on it. With nothing but a blank file, the welcome.
          if (ui.home) {
            const blank =
              saved.documents.length === 1 &&
              saved.documents[0].layers.every((l) => l.pixels.every((c) => !c));
            if (blank) showEmptyHome(editor);
            else uiStore.set({ home: true });
          }
          // The undo history, as it was: a failed read only loses the undo steps.
          try {
            const history = await storage.loadHistory?.();
            if (history?.length && !cancelled) editor.restoreHistories(history);
          } catch {
            /* no history to restore */
          }
          toast(
            saved.documents.length > 1
              ? t('toast.filesRestored', { count: saved.documents.length })
              : t('toast.restored'),
          );
        } else {
          applyLocaleSelection();
          const legacy = await importLegacyWorkspace();

          if (legacy.length && !cancelled) {
            firstRun = false;
            editor.loadDocuments(legacy);
            toast(t('toast.legacyImported', { count: legacy.length }));
          }
        }
      } catch (error) {
        if (isVersionError(error)) {
          // The database was created by a newer version of the app
          if (!localeResolved) applyLocaleSelection();

          setDbOutdated(true);
          return;
        }
        /* first run or storage unavailable: start fresh */
      }
      if (cancelled) return;

      if (!localeResolved) applyLocaleSelection();

      if (firstRun) showEmptyHome(editor);
      refreshTrash(storage);
      setReady(true);

      // A link from the site with a drawing to open (?open=…): straight into the editor with it. After
      // ready, so that autosave keeps it; on a first run, the blank starter file makes way for it, as for
      // any file opened from the home screen.
      if (await openFromUrl(editor)) leaveHome(editor);

      if (showLanguageNotice) {
        toast(t('toast.languageDetected'), {
          label: 'English',
          run: () => {
            setLocale('en', 'manual');
            editor.setLabels(editorLabels());
          },
        });
      }

      setPwaReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [editor, storage]);
  return { ready, pwaReady, dbOutdated };
}

export function App({ editor, storage }: { editor: Editor; storage: StorageAdapter }) {
  useT();
  const actions = useMemo(() => createActions(editor), [editor]);
  const { ready, pwaReady, dbOutdated } = useRestore(editor, storage);
  const isPhone = useMediaQuery(PHONE_QUERY);
  const isTablet = useMediaQuery(TABLET_QUERY);
  const uiHidden = uiStore.use((s) => s.uiHidden);
  const sheet = uiStore.use((s) => s.sheet);
  const panelWidths = uiStore.use((s) => s.panelWidths);
  const home = uiStore.use((s) => s.home);
  const timeline = uiStore.use((s) => s.timeline);
  // A file with no board: no size, coordinates or preview to show.
  const noBoard = useSyncExternalStore(editor.subscribe, () => !isBoard(editor.getState().doc));
  useKeyboardShortcuts(editor, actions);
  // The first time the editor itself shows (not the home screen), a few tips.
  useEffect(() => {
    if (ready && !home) startTourOnce();
  }, [ready, home]);
  useEffect(() => subscribeLocale(() => editor.setLabels(editorLabels())), [editor]);
  useNotices(editor);
  useShiftArrowSteps();
  const flushAutosave = useAutosave(editor, storage, ready);

  const style = {
    '--left-width': `${panelWidths.left}px`,
    '--right-width': `${panelWidths.right}px`,
  } as CSSProperties;
  // Rulers run along the workspace's top and left edges: the panels make room for them.
  const rulers = useSyncExternalStore(editor.subscribe, () => editor.getState().view.rulers);
  const classes = ['app', uiHidden && 'ui-hidden', sheet && `sheet-${sheet}`, rulers && 'has-rulers']
    .filter(Boolean)
    .join(' ');

  return (
    <EditorContext.Provider value={editor}>
      <StorageContext.Provider value={storage}>
        <ActionsContext.Provider value={actions}>
          <div className={classes} style={style}>
            {!isPhone && !isTablet && <MenuBar />}
            {isTablet && <TabletBar />}
            <LeftPanel />
            <main className="workspace">
              <CanvasView />
              <PanelResizer side="left" />
              <PanelResizer side="right" />
              {isPhone && <MobileBar />}
              {!noBoard && <Coordinates />}
              {/* The window's bottom right corner: the version, which opens what's new. */}
              <div className="help-corner">
                <button
                  type="button"
                  className="app-version"
                  data-tip={t('menu.version', { version: __APP_VERSION__ })}
                  onClick={() => window.open(CHANGELOG_URL, '_blank', 'noopener')}
                >
                  v{__APP_VERSION__}
                </button>
              </div>
              {!noBoard && <FloatingPreview />}
              {!noBoard && timeline && <Timeline />}
              <PaletteStrip />
              <ToolOptionsBar />
              <Toolbar />
              <MobileToolbar />
              <MobileSheets />
            </main>
            <RightPanel />
          </div>
          {__PWA_ENABLED__ && pwaReady && <PwaLifecycle flushAutosave={flushAutosave} />}
          {/* Until the saved files are read, nothing says whether the editor or the home screen opens:
              a plain cover, so the editor doesn't flash before the home screen. */}
          {dbOutdated && (
            <div className="boot-cover boot-cover-message" role="alert">
              <p>{t('storage.newerVersion')}</p>
              <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
                {t('toast.reload')}
              </button>
            </div>
          )}
          {!ready && !dbOutdated && <div className="boot-cover" aria-hidden="true" />}
          {home && <HomeScreen />}
          <ColorPicker />
          <ColorAdjustPanel />
          <MenuHost />
          <CommandPalette />
          {/* The tour points at the editor: it waits while the home screen is open. */}
          {!home && <Tour />}
          <Dialogs />
          <Tooltips />
          <Toasts />
        </ActionsContext.Provider>
      </StorageContext.Provider>
    </EditorContext.Provider>
  );
}

export { editorLabels };
