import { useT } from '../../i18n';
import { openDialog, toggleTimeline, uiStore } from '../uiStore';
import { IconButton } from './IconButton';
import { SharedBar } from './SharedBar';

/** Compact top bar shown on small screens; panels become bottom sheets. */
export function MobileBar() {
  const t = useT();

  const sheet = uiStore.use((s) => s.sheet);
  const timeline = uiStore.use((s) => !!s.timeline);

  const toggle = (which: 'left' | 'right') =>
    uiStore.set((s) => ({ sheet: s.sheet === which ? null : which }));

  return (
    <div className="mobile-bar">
      <SharedBar />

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

      <IconButton
        className="icon-btn large btn-primary"
        icon="download"
        iconSize={24}
        label={t('export.button')}
        onClick={() => openDialog({ type: 'export' })}
      />
    </div>
  );
}
