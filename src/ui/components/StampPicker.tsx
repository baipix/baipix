import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getNatureStampPreset, STAMP_COLLECTIONS } from '../../engine/stampBrushes';
import { PaletteIndex } from '../../engine/palette';
import { useT } from '../../i18n';
import { useEditor, useEditorState } from '../EditorContext';
import { Icon } from './Icon';
import { StampThumb } from './StampThumb';

const PICKER_WIDTH = 296;

/**
 * The Stamp tool's choice of stamp: a button with the current one, which opens a grid of all of
 * them, by collection and category, to pick one by how it looks.
 */
export function StampPicker() {
  const t = useT();
  const editor = useEditor();
  const current = useEditorState((s) => s.options.natureStamp);
  const preset = getNatureStampPreset(current);
  const paletteColorsList = useEditorState((s) => s.palette.colors);
  const paletteColorsEnabled = useEditorState((s) => s.options.stampPaletteColors);
  const palette = useMemo(() => new PaletteIndex(paletteColorsList), [paletteColorsList]);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; bottom: number } | null>(null);

  // A click outside, or Escape, closes the grid.
  useEffect(() => {
    if (!at) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!popRef.current?.contains(target) && !buttonRef.current?.contains(target)) setAt(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setAt(null);
      buttonRef.current?.focus();
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [at]);

  // The current stamp gets the focus when the grid opens, for the keyboard.
  useEffect(() => {
    if (at) popRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
  }, [at]);

  const toggle = () => {
    if (at) return setAt(null);
    const r = buttonRef.current!.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, window.innerWidth - PICKER_WIDTH - 8));
    setAt({ left, bottom: window.innerHeight - r.top + 8 });
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="stamp-picker-button"
        aria-haspopup="dialog"
        aria-expanded={!!at}
        data-tip={t('stamp.pick')}
        onClick={toggle}
      >
        {preset && (
          <StampThumb preset={preset} size={20} palette={palette} paletteColors={paletteColorsEnabled} />
        )}
        <span>{preset ? t(preset.labelKey) : ''}</span>
        <Icon name="caret" size={12} />
      </button>
      {at &&
        // In the body: the options bar is moved with a transform, which would move a fixed popover too.
        createPortal(
          <div
            ref={popRef}
            className="popover stamp-picker"
            role="dialog"
            aria-label={t('stamp.pick')}
            style={{ left: at.left, bottom: at.bottom, maxHeight: window.innerHeight - at.bottom - 8 }}
          >
            {STAMP_COLLECTIONS.map((collection) => (
              <section key={collection.id}>
                <div className="popover-header">{t(collection.labelKey)}</div>
                <div className="stamp-picker-body">
                  {collection.categories.map((category) => (
                    <div key={category.id} className="stamp-picker-category">
                      <div className="stamp-picker-label">{t(category.labelKey)}</div>
                      <div className="stamp-picker-grid">
                        {category.presets.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            className="stamp-tile"
                            aria-label={t(p.labelKey)}
                            aria-pressed={p.id === current}
                            data-tip={t(p.labelKey)}
                            onClick={() => {
                              editor.setOption('natureStamp', p.id);
                              setAt(null);
                            }}
                          >
                            <StampThumb preset={p} palette={palette} paletteColors={paletteColorsEnabled} />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
