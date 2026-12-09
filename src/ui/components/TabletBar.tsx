import { useT } from '../../i18n';
import { openDialog, toggleTimeline, uiStore } from '../uiStore';
import { IconButton } from './IconButton';
import { SharedBar } from './SharedBar';
import { ZoomControl } from './ZoomControl';

/** Top bar shown on tablet screens. */
export function TabletBar() {
  const t = useT();

  const timeline = uiStore.use((s) => !!s.timeline);
  const sheet = uiStore.use((s) => s.sheet);

  const toggle = (which: 'left' | 'right') =>
    uiStore.set((s) => ({ sheet: s.sheet === which ? null : which }));

  return (
    <div className="tablet-bar">
      <div className="tablet-bar-file-controls">
        <SharedBar />

        {/* Separate file controls from zoom and workspace controls. */}
        <div className="tablet-bar-divider" />
        <ZoomControl showCaret={false} />
      </div>

      <div className="tablet-bar-workspace-controls">
        {/* Timeline and panel controls. */}
        <IconButton
          className="icon-btn large"
          icon="timeline"
          iconSize={24}
          label={t('timeline.title')}
          pressed={timeline}
          onClick={toggleTimeline}
        />

        <IconButton
          className="icon-btn large"
          icon="layers"
          iconSize={24}
          label={t('panel.left')}
          pressed={sheet === 'left'}
          onClick={() => toggle('left')}
        />

        <IconButton
          className="icon-btn large"
          icon="panel"
          iconSize={24}
          label={t('panel.right')}
          pressed={sheet === 'right'}
          onClick={() => toggle('right')}
        />

        {/* Export action. */}
        <button type="button" className="btn btn-primary" onClick={() => openDialog({ type: 'export' })}>
          {t('export.button')}
        </button>
      </div>
    </div>
  );
}
