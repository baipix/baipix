import { useState, type MouseEvent } from 'react';
import { isMaster } from '../../engine/components';
import { hasVisiblePixels, type LibraryItem, type LibraryKind } from '../../engine/library';
import { useT } from '../../i18n';
import { useEditor, useEditorState } from '../EditorContext';
import { EditableName } from '../components/EditableName';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { openMenu, type MenuItem } from '../components/Menu';
import { openSection, Section } from '../components/Section';
import { Thumbnail } from '../components/Thumbnail';
import { toast } from '../uiStore';

type LibraryFilter = 'all' | LibraryKind;

const FILTER_OPTIONS: LibraryFilter[] = ['all', 'sprite', 'tile', 'component'];

function itemKindIcon(kind: LibraryKind): 'component' | 'repeat' | 'rect' {
  if (kind === 'component') return 'component';
  if (kind === 'tile') return 'repeat';
  return 'rect';
}

function itemMeta(item: LibraryItem): string {
  const size = `${item.width}×${item.height}`;
  const frameCount = item.frames?.length ?? 0;

  // Animated items also show the number of frames
  if (frameCount > 1) return `${size} · ${frameCount}f`;

  return size;
}

/**
 * Shared browser library panel: sprites, tiles and components kept across every file.
 */
export function LibrarySection() {
  const t = useT();
  const editor = useEditor();
  // Store data
  const library = useEditorState((s) => s.library);
  const doc = useEditorState((s) => s.doc);
  const selection = useEditorState((s) => s.selection);
  // Local UI state
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [renamingId, setRenamingId] = useState<string | null>(null);

  // What can be added from the active layer
  const active = doc.layers[doc.activeLayer];
  const hasLayerPixels = !!active && hasVisiblePixels(active.pixels);
  const activeIsMaster = !!active && isMaster(active);

  // Feedback after an add attempt: null means there was nothing to add
  const notifyAdded = (item: LibraryItem | null) => {
    if (!item) {
      toast(t('library.nothingToAdd'));
      return;
    }

    openSection('library');
    toast(t('library.added', { name: item.name }));
  };

  // "+" menu: options depend on the selection and the active layer
  const openAddMenu = (e: MouseEvent<HTMLButtonElement>) => {
    const entries: MenuItem[] = [];

    if (selection) {
      entries.push(
        {
          label: t('library.addSelectionSprite'),
          disabled: !hasLayerPixels,
          onSelect: () => notifyAdded(editor.addLibraryItemFromSelection('sprite')),
        },
        {
          label: t('library.addSelectionTile'),
          disabled: !hasLayerPixels,
          onSelect: () => notifyAdded(editor.addLibraryItemFromSelection('tile')),
        },
        '-',
      );
    }

    if (activeIsMaster) {
      entries.push(
        {
          label: t('library.addComponent'),
          onSelect: () => notifyAdded(editor.addLibraryItemFromComponent()),
        },
        '-',
      );
    }

    entries.push(
      {
        label: t('library.addLayerSprite'),
        disabled: !hasLayerPixels,
        onSelect: () => notifyAdded(editor.addLibraryItemFromLayer('sprite')),
      },
      {
        label: t('library.addLayerTile'),
        disabled: !hasLayerPixels,
        onSelect: () => notifyAdded(editor.addLibraryItemFromLayer('tile')),
      },
    );

    openMenu(e.currentTarget, entries);
  };

  // Item menu, shared by right-click and the "more" button
  const openItemMenu = (target: HTMLElement, item: LibraryItem) => {
    openMenu(target, [
      {
        label: t('library.rename'),
        onSelect: () => setRenamingId(item.id),
      },
      '-',
      {
        label: t('library.delete'),
        onSelect: () => {
          editor.deleteLibraryItem(item.id);
          toast(t('library.deleted', { name: item.name }));
        },
      },
    ]);
  };

  // Filtering
  const filterLabel = (value: LibraryFilter): string => {
    const labelKeys = {
      sprite: 'library.filterSprites',
      tile: 'library.filterTiles',
      component: 'library.filterComponents',
      all: 'library.filterAll',
    } as const;

    return t(labelKeys[value]);
  };

  const showsAll = filter === 'all';
  const visibleItems = showsAll ? library : library.filter((item) => item.kind === filter);

  return (
    <Section
      id="library"
      title={t('section.library')}
      info={t('library.hint')}
      aside={<IconButton icon="plus" label={t('library.add')} aria-haspopup="menu" onClick={openAddMenu} />}
    >
      {/* Filters */}
      {library.length > 0 && (
        <div className="segmented library-filters" role="group" aria-label={t('library.filter')}>
          {FILTER_OPTIONS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {filterLabel(value)}
            </button>
          ))}
        </div>
      )}

      {/* Empty states: no items at all, or none match the filter */}
      {library.length === 0 && <p className="hint">{t('library.empty')}</p>}

      {library.length > 0 && visibleItems.length === 0 && <p className="hint">{t('library.emptyFilter')}</p>}

      {/* Items */}
      {visibleItems.length > 0 && (
        <div className="item-list">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="item library-item"
              onContextMenu={(e) => {
                e.preventDefault();
                openItemMenu(e.currentTarget, item);
              }}
            >
              <Thumbnail
                pixels={() => item.pixels}
                width={item.width}
                height={item.height}
                version={item.updatedAt}
                fit
              />
              <span
                className={item.kind === 'component' ? 'component-icon' : 'library-kind-icon'}
                aria-hidden="true"
              >
                <Icon name={itemKindIcon(item.kind)} size={12} />
              </span>
              <EditableName
                value={item.name}
                startEditing={renamingId === item.id}
                onEditingStarted={() => setRenamingId(null)}
                onRename={(name) => editor.renameLibraryItem(item.id, name)}
              />
              <span className="library-meta">{itemMeta(item)}</span>
              <IconButton
                icon="more"
                className="icon-btn item-action"
                label={t('library.itemActions')}
                aria-haspopup="menu"
                onClick={(e) => {
                  e.stopPropagation();
                  openItemMenu(e.currentTarget, item);
                }}
              />
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}
