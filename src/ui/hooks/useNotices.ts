import { useEffect } from 'react';
import type { Editor, Notice } from '../../engine/editor';
import { t } from '../../i18n';
import { toast } from '../uiStore';

const message = (n: Notice): string => {
  switch (n.type) {
    case 'layerHidden':
      return t('toast.layerHidden');
    case 'layerLocked':
      return t('toast.layerLocked');
    case 'boardLocked':
      return t('toast.boardLocked');
    case 'colorInPalette':
      return t('toast.colorInPalette');
    case 'colorNotInPalette':
      return t('toast.colorNotInPalette');
    case 'emptyDrawing':
      return t('toast.emptyDrawing');
    case 'rampAdded':
      return n.count ? t('toast.rampAdded', { count: n.count }) : t('toast.rampExists');
    case 'extracted':
      return t('toast.extracted', { count: n.count });
    case 'pasted':
      return t('toast.pasted');
    case 'layersPasted':
      return n.count > 1 ? t('toast.layersPasted', { count: n.count }) : t('toast.layerPasted');
    case 'boardPasted':
      return t('toast.boardPasted', { name: n.name });
    case 'merged':
      return t('toast.merged');
    case 'groupTooDeep':
      return t('toast.groupTooDeep');
    case 'instanceLocked':
      return t('toast.instanceLocked');
    case 'componentCreated':
      return t('toast.componentCreated');
    case 'layerFrames':
      return t('toast.layerFrames');
    case 'layerToBoard':
      return t('toast.layerToBoard', { board: n.board });
  }
};

/** Turns engine notices into translated toasts. */
export function useNotices(editor: Editor) {
  useEffect(
    () =>
      editor.onNotice((n) =>
        // Painting on an instance: the way to its component, right there.
        n.type === 'instanceLocked'
          ? toast(message(n), { label: t('component.goTo'), run: () => editor.goToMaster() })
          : toast(message(n)),
      ),
    [editor],
  );
}
