import { useEffect, useRef } from 'react';
import { alpha, opaque, toCss, toHex, type Color } from '../../engine/color';
import { useT } from '../../i18n';
import { useEditor, useEditorState } from '../EditorContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { TABLET_PORTRAIT_QUERY } from '../layout';
import { uiStore, type ColorSlot } from '../uiStore';

const LONG_PRESS = 450;

/**
 * An upright tablet's palette, a strip along the bottom, since the properties panel is closed
 * there: the two colors (a tap opens the picker), then the file's palette in one row that scrolls.
 * A tap on a swatch picks the color drawn with, a long press the one behind.
 */
export function PaletteStrip() {
  const upright = useMediaQuery(TABLET_PORTRAIT_QUERY);
  return upright ? <Strip /> : null;
}

function Strip() {
  const t = useT();
  const editor = useEditor();
  const primary = useEditorState((s) => s.primary);
  const secondary = useEditorState((s) => s.secondary);
  const colors = useEditorState((s) => s.palette.colors);
  const ref = useRef<HTMLDivElement>(null);
  const press = useRef<{ timer: number; long: boolean } | null>(null);

  // The timeline, the tool options and the rail move up to stay above it.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const ro = new ResizeObserver(() => root.style.setProperty('--strip-space', `${el.offsetHeight + 12}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--strip-space');
    };
  }, []);

  // The current swatch stays in view when the palette is longer than the strip.
  useEffect(() => {
    ref.current
      ?.querySelector('.color-strip-swatch.is-primary')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [primary]);

  // The picker opens just above the strip (it sits 48px above the top it's given, and is ~470px tall).
  const edit = (slot: ColorSlot) => {
    const top = (ref.current?.getBoundingClientRect().top ?? innerHeight) - 430;
    uiStore.set((s) => ({ picker: s.picker?.slot === slot ? null : { slot, top } }));
  };
  const current = (c: Color, of: Color) => alpha(of) > 0 && opaque(of) === c;
  const chip = (slot: ColorSlot, color: Color, label: string) => (
    <button
      type="button"
      className={`color-strip-chip is-${slot}${alpha(color) ? '' : ' is-clear'}`}
      aria-label={`${label} ${toHex(color).toUpperCase()}`}
      onClick={() => edit(slot)}
    >
      <i style={{ background: alpha(color) ? toCss(color) : undefined }} />
    </button>
  );

  return (
    <div ref={ref} className="color-strip" role="toolbar" aria-label={t('section.colors')}>
      <div className="color-strip-chips">
        {chip('primary', primary, t('color.primary'))}
        {chip('secondary', secondary, t('color.secondary'))}
      </div>
      <div className="color-strip-swatches">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            className={`color-strip-swatch${current(c, primary) ? ' is-primary' : ''}${
              current(c, secondary) ? ' is-secondary' : ''
            }`}
            style={{ background: toCss(c) }}
            aria-label={toHex(c).slice(1).toUpperCase()}
            onPointerDown={() => {
              const p = { timer: 0, long: false };
              p.timer = window.setTimeout(() => {
                p.long = true;
                editor.setColor('secondary', c);
              }, LONG_PRESS);
              press.current = p;
            }}
            onPointerUp={() => clearTimeout(press.current?.timer)}
            onPointerLeave={() => clearTimeout(press.current?.timer)}
            onPointerCancel={() => clearTimeout(press.current?.timer)}
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => {
              if (!press.current?.long) editor.setColor('primary', c);
              press.current = null;
            }}
          />
        ))}
      </div>
    </div>
  );
}
