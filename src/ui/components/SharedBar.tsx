import { fileNameOf } from '../../engine/document';
import { useT } from '../../i18n';
import { useActions } from '../ActionsContext';
import { useEditor, useEditorState } from '../EditorContext';
import { filesMenu, mainMenu } from '../menus';
import { uiStore } from '../uiStore';
import { IconButton } from './IconButton';
import { openMenu } from './Menu';
import { Icon } from './Icon';

/** Shared logo and file controls used by phone and tablet bars. */
export function SharedBar() {
  const t = useT();
  const editor = useEditor();
  const actions = useActions();

  const name = useEditorState((s) => s.doc.name);
  const fileName = useEditorState((s) => fileNameOf(s.doc));
  const fileId = useEditorState((s) => s.activeId);
  const renaming = uiStore.use((s) => s.renamingFile);

  return (
    <>
      {/* Logo opens the main menu. */}
      <IconButton
        className="icon-btn large"
        icon="logo"
        iconSize={24}
        label={t('menu.main')}
        caret
        aria-haspopup="menu"
        onClick={(e) => openMenu(e.currentTarget, mainMenu(editor, actions))}
      />

      {/* File name opens the files menu; Rename turns it into an input. */}
      {renaming ? (
        <input
          className="mobile-name is-editing"
          defaultValue={fileName}
          aria-label={t('file.name')}
          spellCheck={false}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onBlur={(e) => {
            const value = e.currentTarget.value.trim();
            if (value) editor.renameFile(fileId, value);
            uiStore.set({ renamingFile: false });
          }}
          onKeyDown={(e) => {
            e.stopPropagation();

            // Escape leaves the name unchanged.
            if (e.key === 'Escape') e.currentTarget.value = '';

            if (e.key === 'Enter' || e.key === 'Escape') {
              e.currentTarget.blur();
            }
          }}
        />
      ) : (
        <button
          type="button"
          className="mobile-name mobile-name-menu"
          aria-haspopup="menu"
          onClick={(e) => openMenu(e.currentTarget, filesMenu(editor))}
        >
          {/* Keep the file name separate so it can truncate independently. */}
          <span className="mobile-name-text">{name}</span>
          <Icon name="caret" size={12} />
        </button>
      )}
    </>
  );
}
