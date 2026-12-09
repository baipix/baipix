import { useSyncExternalStore } from 'react';
import { useEditor } from '../EditorContext';
import { zoomMenu } from '../menus';
import { viewport } from '../viewport';
import { openMenu } from './Menu';

interface ZoomControlProps {
  showCaret: boolean;
}

/** Zoom control shared by desktop and tablet bars. */
export function ZoomControl({ showCaret }: ZoomControlProps) {
  const editor = useEditor();

  const zoom = useSyncExternalStore(viewport.subscribe, () => viewport.pixelZoom);

  return (
    <button
      type="button"
      className="zoom-button"
      aria-haspopup="menu"
      onClick={(e) => openMenu(e.currentTarget, zoomMenu(editor))}
      onDoubleClick={() => viewport.fit(editor.getState().doc)}
    >
      {Math.round(zoom * 100)} %{showCaret && <span className="caret">▾</span>}
    </button>
  );
}
