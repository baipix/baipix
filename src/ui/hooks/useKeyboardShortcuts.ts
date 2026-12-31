import { useEffect } from 'react';
import type { Editor } from '../../engine/editor';
import type { Actions } from '../actions';
import { isMenuOpen } from '../components/Menu';
import { renameFile, toggleGrayscale, togglePreview } from '../menus';
import { keyState } from '../keyState';
import { TOOL_LIST } from '../tools';
import { frameCount } from '../../engine/frames';
import { stepFrame, togglePlay } from '../playback';
import { openAdjust, openDialog, toggleLayersPanel, toggleTimeline, uiStore } from '../uiStore';
import { viewport } from '../viewport';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && !!target.closest('input, textarea, select, [contenteditable]');

/** Global keyboard shortcuts. Uses `event.code` for digits so AZERTY layouts work too. */
/** How short a press of Space plays or pauses instead of panning, in ms. */
const SPACE_TAP_MS = 250;

export function useKeyboardShortcuts(editor: Editor, actions: Actions) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Undo and redo in a number field (the canvas size, an opacity…): the editor's, not the
      // field's text. The field commits what was typed first, so that's what gets undone.
      if (
        (e.metaKey || e.ctrlKey) &&
        e.code === 'KeyZ' &&
        e.target instanceof HTMLInputElement &&
        e.target.type === 'number' &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault();
        e.target.blur();
        // Once the field has shown what it committed: then it sees the value change back.
        const redo = e.shiftKey;
        return void setTimeout(() => (redo ? editor.redo() : editor.undo()));
      }
      if (isMenuOpen() || document.querySelector('dialog[open]') || isTyping(e.target)) return;
      if (uiStore.get().home) return;
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      // Like Figma: Cmd/Ctrl+Shift+\ folds the Layers panel into a pill, or unfolds it.
      if (mod && e.shiftKey && e.code === 'Backslash') {
        e.preventDefault();
        return toggleLayersPanel();
      }
      if (e.code === 'Space') {
        if (!keyState.space) spaceTap = { at: performance.now(), panned: false };
        keyState.space = true;
        document.body.classList.add('is-panning');
        e.preventDefault();
        return;
      }

      // `@` toggles the interface. Checked before modifiers: AltGr (AZERTY on Windows) reports Ctrl+Alt.
      if (e.key === '@') {
        e.preventDefault();
        return uiStore.set((s) => ({ uiHidden: !s.uiHidden }));
      }

      if (mod) {
        const handled = (() => {
          // Ctrl/Cmd+Alt+K, like Figma: by key position, since Alt changes the character on a Mac.
          if (e.altKey && e.code === 'KeyK') return (editor.createComponent(), true);
          // Arrange, as in Figma: ] forward and [ backward, with Shift all the way. By key position, so
          // it works on keyboards where the brackets need another key.
          if (e.code === 'BracketRight' || e.code === 'BracketLeft') {
            const direction = e.code === 'BracketRight' ? 1 : -1;
            if (e.shiftKey) editor.moveLayerToEnd(direction);
            else editor.moveLayer(direction);
            return true;
          }
          if (e.altKey && e.code === 'KeyB') return (editor.detachInstance(), true);
          if (key === 'z' && !e.shiftKey) return (editor.undo(), true);
          if ((key === 'z' && e.shiftKey) || key === 'y') return (editor.redo(), true);
          if (key === 'c' && e.shiftKey) return (void actions.copySvg(), true);
          const selectedBoards = editor.getState().selectedBoards;
          if (key === 'c' && selectedBoards.length === 1) return (actions.copyBoard(selectedBoards[0]), true);
          // In the Layers panel, or with no pixels selected: whole layers. Pixels selected: those pixels.
          const wholeLayers =
            (e.target instanceof HTMLElement && !!e.target.closest('.item-list')) ||
            !editor.getState().selection;
          if ((key === 'c' || key === 'x') && wholeLayers) return (actions.copyLayers(key === 'x'), true);
          if (key === 'c' || key === 'x') return (actions.copyPixels(key === 'x'), true);
          if (key === 'i' && e.shiftKey) return (editor.invertSelection(), true);
          if (key === 'a') return (editor.selectAll(), true);
          if (key === 'd') return (editor.deselect(), true);
          if (key === 'e' || key === 's') return (openDialog({ type: 'export' }), true);
          if (key === 'o') return (void actions.openDocument(), true);
          if (key === 'u') return (openAdjust('all'), true);
          if (key === 'k') return (uiStore.set({ commandPalette: true }), true);
          if (key === 'g' && !e.shiftKey) return (editor.groupSelection(), true);
          if (key === 'g' && e.shiftKey) {
            const group = editor.getState().selectedGroup;
            if (group) editor.ungroup(group);
            return true;
          }
          // The browser's own zoom keys zoom the canvas instead.
          if (e.key === '=' || e.key === '+') return (viewport.step(1), true);
          if (e.key === '-') return (viewport.step(-1), true);
          if (e.code === 'Digit0' || e.code === 'Numpad0') return (viewport.fit(editor.getState().doc), true);
          return false;
        })();
        if (handled) e.preventDefault();
        return;
      }

      // A repeat grid or an extrusion being set up: Enter keeps it, Escape drops it.
      if (editor.getState().repeat && (e.key === 'Enter' || e.key === 'Escape')) {
        e.preventDefault();
        return editor.endRepeat(e.key === 'Enter');
      }
      if (editor.getState().extrude && (e.key === 'Enter' || e.key === 'Escape')) {
        e.preventDefault();
        return editor.endExtrude(e.key === 'Enter');
      }
      if (e.key === 'Escape') {
        if (editor.getState().selectedBoards.length) return editor.selectBoards([]);
        if (uiStore.get().picker) uiStore.set({ picker: null });
        else if (editor.getState().pickingBackground && !editor.isStroking) editor.cancelBackgroundPick();
        else if (editor.getState().referenceSelected) editor.deselectReference();
        else if (editor.isStroking) editor.cancelStroke();
        // The pixel selection first, then up to the group around (like Figma), then the layer.
        else if (editor.getState().selection) editor.deselect();
        else if (!editor.selectParent()) editor.deselectLayers();
        return;
      }
      if (e.key === '?') return openDialog({ type: 'shortcuts' });
      if (e.key === 'F2') return (e.preventDefault(), renameFile());
      // Tab hides the interface, like in Photoshop, unless it's moving the focus along the buttons.
      if (e.key === 'Tab' && !e.shiftKey && !e.altKey) {
        const focus = document.activeElement;
        if (focus && focus !== document.body && !focus.closest('.workspace')) return;
        e.preventDefault();
        return uiStore.set((s) => ({ uiHidden: !s.uiHidden }));
      }
      if (e.shiftKey && e.code === 'Digit1') return viewport.fit(editor.getState().doc);
      if (e.shiftKey && e.code === 'Digit0') return viewport.zoomTo(1);
      if (e.shiftKey && !e.altKey) {
        const toggles = { g: 'grid', t: 'tile', x: 'mirrorX', y: 'mirrorY' } as const;
        const view = toggles[key as keyof typeof toggles];
        if (view) return editor.toggleView(view);
        const { doc } = editor.getState();
        const command = {
          p: togglePreview,
          b: toggleGrayscale,
          a: toggleTimeline,
          n: () => editor.addLayer(),
          d: () => editor.duplicateLayer(),
          m: () => doc.activeLayer > 0 && editor.mergeDown(),
          h: () => editor.flip(true),
          v: () => editor.flip(false),
          r: () => editor.rotate(),
          o: () => openAdjust('layer', 'outline'),
        }[key];
        if (command) return (e.preventDefault(), command());
      }
      // Alt+letter (by key position: on a Mac, Alt changes the character): align, like in Figma.
      if (e.altKey && !mod) {
        if (e.shiftKey && e.code === 'KeyR') return (e.preventDefault(), editor.rotate(false));
        const to = (
          {
            KeyA: 'left',
            KeyH: 'centerX',
            KeyD: 'right',
            KeyW: 'top',
            KeyV: 'centerY',
            KeyS: 'bottom',
          } as const
        )[e.code as 'KeyA'];
        if (to && !e.shiftKey) return (e.preventDefault(), editor.align(to));
      }
      // Frames, like in Aseprite: comma and period step through, Enter plays (Alt+N and Alt+B add one, below).
      if (e.key === ',' || e.key === '.') return stepFrame(editor, e.key === ',' ? -1 : 1);
      if (e.key === 'Enter' && uiStore.get().timeline) return (e.preventDefault(), togglePlay(editor));
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const { doc } = editor.getState();
        if (e.key === 'ArrowUp' && doc.activeLayer < doc.layers.length - 1) editor.moveLayer(1);
        if (e.key === 'ArrowDown' && doc.activeLayer > 0) editor.moveLayer(-1);
        return;
      }
      // A handle held (a scale or a rotation under way): the keys that edit wait for its end.
      if (editor.isScaling) return;
      // Alt+N adds a frame, Alt+B an empty one.
      if (e.altKey && !e.shiftKey && (e.code === 'KeyN' || e.code === 'KeyB')) {
        e.preventDefault();
        uiStore.set({ timeline: true });
        return editor.addFrame(e.code === 'KeyB');
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (editor.getState().referenceSelected) return actions.removeReference();
        // Boards selected as boards: they go (Undo in the toast).
        if (editor.getState().selectedBoards.length) return actions.deleteSelectedBoards();
        if (e.shiftKey) return editor.fill();
        // Pixels selected: they're cleared. Nothing selected: the layer goes, like in Figma (Undo in the toast).
        return editor.getState().selection ? editor.clearSelection() : actions.deleteLayers();
      }
      if (e.key.startsWith('Arrow') && (editor.getState().tool === 'move' || editor.getState().selection)) {
        e.preventDefault();
        const d = e.shiftKey ? 8 : 1;
        const [dx, dy] = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[
          e.key
        ] ?? [0, 0];
        return editor.nudge(dx, dy);
      }
      if (e.key === '+' || e.key === '=') return viewport.step(1);
      if (e.key === '-' || e.key === '_') return viewport.step(-1);
      const digit = /^(Digit|Numpad)([1-9])$/.exec(e.code);
      if (digit && !e.shiftKey) return editor.setOption('size', Number(digit[2]));
      if (key === 'x' && !e.shiftKey) return editor.swapColors();
      // Tools without a shortcut have an empty one: never match it (some keys have no name).
      const tool = key ? TOOL_LIST.find((x) => x.shortcut && x.shortcut.toLowerCase() === key) : undefined;
      if (tool && !e.shiftKey && !e.altKey) editor.setTool(tool.id);
    };
    const release = () => {
      keyState.space = false;
      spaceTap = null;
      document.body.classList.remove('is-panning');
    };
    // Space held pans the view; tapped with the timeline open, it plays or pauses, like in video editors.
    let spaceTap: { at: number; panned: boolean } | null = null;
    const onPointerDown = () => spaceTap && (spaceTap.panned = true);
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tap = spaceTap;
      release();
      if (!tap || tap.panned || performance.now() - tap.at > SPACE_TAP_MS) return;
      if (uiStore.get().timeline && frameCount(editor.getState().doc) > 1) togglePlay(editor);
    };
    const onPaste = (e: ClipboardEvent) => {
      if (isTyping(e.target) || uiStore.get().home) return;
      const files = [...(e.clipboardData?.files ?? [])];
      const html = e.clipboardData?.getData('text/html') ?? '';
      void actions.pasteFromClipboard(files, html);
      if (files.length || html || editor.hasClipboard()) e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('blur', release);
    document.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('blur', release);
      document.removeEventListener('paste', onPaste);
    };
  }, [editor, actions]);
}
