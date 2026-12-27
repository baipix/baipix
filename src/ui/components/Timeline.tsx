import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { alpha } from '../../engine/color';
import { flattenFrame } from '../../engine/composite';
import { activeFrame, celOf, DURATION, frameCount, ONION, totalDuration } from '../../engine/frames';
import { useT } from '../../i18n';
import { useEditor, useEditorState } from '../EditorContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { pause, playbackStore, togglePlay } from '../playback';
import { toggleOnion, toggleTimeline, uiStore, type UiState } from '../uiStore';
import { IconButton } from './IconButton';
import { openMenu } from './Menu';
import { NumberField } from './NumberField';
import { Thumbnail } from './Thumbnail';
import { PHONE_QUERY } from '../layout';

/**
 * The active board's frames, under the canvas: a row per layer (the top one first), a column per
 * frame, a dot where the layer has pixels on that frame. Clicking a cell shows its frame and picks
 * its layer; dragging a frame's number moves the frame. Shift-click a frame's number picks every
 * frame up to it, Cmd/Ctrl-click adds or removes one: the duration and Delete then apply to them all.
 */
const setOnion = (change: Partial<UiState['onion']>) =>
  uiStore.set((s) => ({ onion: { ...s.onion, ...change } }));

/** Durations offered in a frame's menu on a touch screen, where there's no field to type in. */
const DURATIONS = [50, 80, 100, 150, 200, 300, 500, 1000];
/** How long a finger stays on a frame to open its menu, and how far it may drift meanwhile. */
const LONG_PRESS_MS = 450;
const LONG_PRESS_SLOP = 8;

export function Timeline() {
  const t = useT();
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  useEditorState((s) => s.revision);
  const pixelRevision = useEditorState((s) => s.pixelRevision);
  const playing = playbackStore.use((s) => s.playing);
  const onion = uiStore.use((s) => s.onion);
  const ref = useRef<HTMLDivElement>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  // The frames picked with Shift or Cmd/Ctrl, by id so they follow a move; fewer than two: the shown one.
  const [picked, setPicked] = useState<string[]>([]);
  const anchor = useRef(0);
  // On a touch screen or a phone: one strip, the frames as thumbnails; the size of a tablet keeps the duration.
  const touch = useMediaQuery(`(pointer: coarse), ${PHONE_QUERY}`);
  const phone = useMediaQuery(PHONE_QUERY);
  const count = frameCount(doc);
  const shown = activeFrame(doc);
  const duration = doc.frames?.[shown].duration;
  const ids = doc.frames?.map((f) => f.id) ?? [];
  const pickedFrames = ids.flatMap((id, f) => (picked.includes(id) ? [f] : []));
  // Showing a frame outside the pick (playing, stepping, a cell clicked) leaves it aside.
  const selected = pickedFrames.length > 1 && pickedFrames.includes(shown) ? pickedFrames : [shown];
  const isSelected = (f: number) => selected.length > 1 && selected.includes(f);

  // Another board: nothing picked.
  useEffect(() => setPicked([]), [doc.id]);

  const pickFrame = (e: ReactMouseEvent, f: number) => {
    pause();
    if (e.shiftKey) {
      // From the last frame clicked while picking, or else from the shown one.
      const start = selected.length > 1 ? anchor.current : shown;
      const [from, to] = [Math.min(start, f), Math.max(start, f)];
      setPicked(ids.slice(from, to + 1));
    } else if (e.metaKey || e.ctrlKey) {
      const current = selected.map((s) => ids[s]);
      const id = ids[f];
      const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
      setPicked(next);
      anchor.current = f;
      // Removed from the pick: the shown frame stays, or moves to another picked one if it was this one.
      if (!next.includes(id)) {
        if (f === shown && next.length) editor.setFrame(ids.indexOf(next[next.length - 1]));
        return;
      }
    } else {
      setPicked([]);
      anchor.current = f;
    }
    editor.setFrame(f);
  };

  const deleteSelected = () => {
    editor.deleteFrames(selected);
    setPicked([]);
  };

  // Which layers have pixels on which frame, for the dots.
  const drawn = useMemo(
    () =>
      doc.layers.map((layer) =>
        Array.from({ length: count }, (_, f) => celOf(doc, layer, f).pixels.some((c) => alpha(c) > 0)),
      ),
    // The document changes in place: its pixelRevision says when pixels change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [doc, count, pixelRevision],
  );

  // The toolbar and the tool options move up to stay above it.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const ro = new ResizeObserver(() =>
      root.style.setProperty('--timeline-space', `${el.offsetHeight + 12}px`),
    );
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--timeline-space');
    };
  }, []);

  // Drawing on the canvas stops the playing, so it lands on the frame in view.
  useEffect(() => {
    const onDown = (e: PointerEvent) => (e.target as Element).closest?.('.canvas-wrap') && pause();
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      pause();
    };
  }, []);

  const frameMenu = (anchor: HTMLElement, f: number) => {
    pause();
    // On a picked frame, the menu is for all of them; elsewhere, for that frame alone.
    const many = isSelected(f);
    if (!many) setPicked([]);
    editor.setFrame(f);
    const ms = doc.frames?.[f].duration ?? 0;
    const speedItems = [
      { label: t('timeline.faster'), onSelect: () => editor.scaleFrameDurations(0.5, selected) },
      { label: t('timeline.slower'), onSelect: () => editor.scaleFrameDurations(2, selected) },
    ];
    openMenu(anchor, [
      ...(touch
        ? [
            {
              label: `${t('timeline.duration')} (${ms} ms)`,
              items: [
                ...[...new Set([...DURATIONS, ms])]
                  .sort((a, b) => a - b)
                  .map((d) => ({
                    label: `${d} ms`,
                    checked: d === ms,
                    onSelect: () => editor.setFrameDuration(d, many ? selected : [f]),
                  })),
                ...(many ? ['-' as const, ...speedItems] : []),
              ],
            },
            '-' as const,
          ]
        : []),
      { label: t('timeline.add'), icon: 'plus', shortcut: 'Alt+N', onSelect: () => editor.addFrame() },
      {
        label: t('timeline.addEmpty'),
        icon: 'frameEmpty',
        shortcut: 'Alt+B',
        onSelect: () => editor.addFrame(true),
      },
      ...(many && !touch ? [{ label: t('timeline.speed'), items: speedItems }] : []),
      {
        label: many ? t('timeline.copyFrames', { n: selected.length }) : t('timeline.copy'),
        icon: 'duplicate',
        onSelect: () => editor.copyFrames(many ? selected : [f]),
      },
      {
        label: t('timeline.paste'),
        icon: 'paste',
        disabled: !editor.canPasteFrames(),
        onSelect: () => (setPicked([]), editor.pasteFrames()),
      },
      '-',
      {
        label: t('timeline.reverse'),
        icon: 'swap',
        disabled: !many,
        onSelect: () => editor.reverseFrames(selected),
      },
      '-',
      {
        label: many ? t('timeline.deleteFrames', { n: selected.length }) : t('timeline.delete'),
        icon: 'trash',
        disabled: count < 2,
        onSelect: () => (many ? deleteSelected() : editor.deleteFrame(f)),
      },
    ]);
  };

  // The thumbnails: each frame as it looks, all its layers.
  const pictures = useMemo(
    () => (touch ? Array.from({ length: count }, (_, f) => flattenFrame(doc, f)) : []),
    // The document changes in place: its pixelRevision says when pixels change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [touch, doc, count, pixelRevision],
  );
  const strip = useRef<HTMLDivElement>(null);
  // The shown frame stays in view as it changes, playing included.
  useEffect(() => {
    strip.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [shown, touch]);

  // A long press on a frame opens its menu; the tap that ends it doesn't also pick the frame.
  const press = useRef<{ timer: number; x: number; y: number; opened: boolean } | null>(null);
  const endPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
  };
  const startPress = (e: ReactPointerEvent<HTMLElement>, f: number) => {
    endPress();
    const anchor = e.currentTarget;
    const at = { x: e.clientX, y: e.clientY, opened: false };
    press.current = {
      ...at,
      timer: window.setTimeout(() => {
        if (press.current) press.current.opened = true;
        frameMenu(anchor, f);
      }, LONG_PRESS_MS),
    };
  };
  const movePress = (e: ReactPointerEvent) => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > LONG_PRESS_SLOP) endPress();
  };

  if (touch)
    return (
      <div className="timeline is-touch" ref={ref}>
        <IconButton
          icon={playing ? 'pause' : 'play'}
          label={playing ? t('timeline.pause') : t('timeline.play')}
          onClick={() => togglePlay(editor)}
          disabled={count < 2}
        />
        <span className="timeline-divider" />
        <div className="timeline-thumbs" ref={strip}>
          {pictures.map((pixels, f) => (
            <button
              key={doc.frames?.[f].id ?? f}
              type="button"
              className={`timeline-thumb${f === shown ? ' is-active' : ''}`}
              aria-pressed={f === shown}
              aria-label={t('timeline.frame', { n: f + 1, ms: doc.frames?.[f].duration ?? 0 })}
              onPointerDown={(e) => startPress(e, f)}
              onPointerMove={movePress}
              onPointerUp={endPress}
              onPointerCancel={endPress}
              onClick={(e) => {
                if (press.current?.opened) return void (press.current = null);
                pickFrame(e, f);
              }}
              onContextMenu={(e) => {
                // Android sends its own long press as a context menu: the one opened above is enough.
                e.preventDefault();
                if (!press.current?.opened) frameMenu(e.currentTarget, f);
              }}
            >
              <Thumbnail
                pixels={() => pixels}
                width={doc.width}
                height={doc.height}
                version={pixelRevision}
                size={36}
              />
              <span className="timeline-thumb-number">{f + 1}</span>
            </button>
          ))}
        </div>
        {count > 1 && (
          <span className="timeline-total">
            {!phone && selected.length > 1 && `${totalDuration(doc, selected)} / `}
            {totalDuration(doc)} ms
          </span>
        )}
        <IconButton icon="plus" label={t('timeline.add')} onClick={() => editor.addFrame()} />
        {!phone && duration !== undefined && (
          <div className="timeline-duration">
            <NumberField
              value={duration}
              min={DURATION.min}
              max={DURATION.max}
              suffix="ms"
              ariaLabel={t('timeline.duration')}
              label={t('timeline.duration')}
              sensitivity={1}
              onChange={(ms, final) => final && editor.setFrameDuration(ms, selected)}
            />
          </div>
        )}
        <IconButton
          icon="onion"
          label={t('timeline.onion')}
          pressed={onion.on}
          onClick={toggleOnion}
          disabled={count < 2}
        />
      </div>
    );

  const rows = doc.layers.map((layer, index) => ({ layer, index })).reverse();

  return (
    <div className="timeline" ref={ref}>
      <div className="timeline-bar">
        <span className="timeline-title">{t('timeline.title')}</span>
        <IconButton
          icon="first"
          label={t('timeline.first')}
          onClick={() => (pause(), editor.setFrame(0))}
          disabled={count < 2}
        />
        <IconButton
          icon={playing ? 'pause' : 'play'}
          label={playing ? t('timeline.pause') : t('timeline.play')}
          shortcut="Enter"
          onClick={() => togglePlay(editor)}
          disabled={count < 2}
        />
        <span className="timeline-count">
          {shown + 1} / {count}
        </span>
        {count > 1 && (
          <span className="timeline-total">
            {selected.length > 1 && `${totalDuration(doc, selected)} / `}
            {totalDuration(doc)} ms
          </span>
        )}
        {duration !== undefined && (
          <div className="timeline-duration">
            <NumberField
              value={duration}
              min={DURATION.min}
              max={DURATION.max}
              suffix="ms"
              ariaLabel={t('timeline.duration')}
              label={t('timeline.duration')}
              sensitivity={1}
              onChange={(ms, final) => final && editor.setFrameDuration(ms, selected)}
            />
          </div>
        )}
        <IconButton
          icon="onion"
          label={t('timeline.onion')}
          pressed={onion.on}
          onClick={toggleOnion}
          disabled={count < 2}
        />
        {onion.on && count > 1 && (
          <div className="timeline-onion">
            <NumberField
              value={onion.before}
              min={0}
              max={ONION.max}
              ariaLabel={t('timeline.onionBefore')}
              label={t('timeline.onionBefore')}
              sensitivity={12}
              onChange={(before) => setOnion({ before })}
            />
            <NumberField
              value={onion.after}
              min={0}
              max={ONION.max}
              ariaLabel={t('timeline.onionAfter')}
              label={t('timeline.onionAfter')}
              sensitivity={12}
              onChange={(after) => setOnion({ after })}
            />
            <NumberField
              slider
              value={Math.round(onion.opacity * 100)}
              min={5}
              max={100}
              suffix="%"
              ariaLabel={t('timeline.onionOpacity')}
              label="◐"
              onChange={(v) => setOnion({ opacity: v / 100 })}
            />
            <IconButton
              icon="loop"
              label={t('timeline.onionLoop')}
              pressed={!!onion.loop}
              onClick={() => setOnion({ loop: !onion.loop })}
            />
            <IconButton
              icon="layers"
              label={t('timeline.onionActiveLayer')}
              pressed={!!onion.activeLayerOnly}
              onClick={() => setOnion({ activeLayerOnly: !onion.activeLayerOnly })}
            />
            <IconButton
              icon="tint"
              label={t('timeline.onionTint')}
              pressed={onion.tint !== false}
              onClick={() => setOnion({ tint: onion.tint === false })}
            />
          </div>
        )}
        <span className="timeline-spacer" />
        <IconButton
          icon="plus"
          label={t('timeline.add')}
          shortcut="Alt+N"
          onClick={() => editor.addFrame()}
        />
        <IconButton
          icon="trash"
          label={
            selected.length > 1 ? t('timeline.deleteFrames', { n: selected.length }) : t('timeline.delete')
          }
          onClick={deleteSelected}
          disabled={count < 2}
        />
        <IconButton icon="close" label={t('timeline.hide')} shortcut="Shift+A" onClick={toggleTimeline} />
      </div>
      <div
        className="timeline-grid"
        style={{ gridTemplateColumns: `var(--timeline-names) repeat(${count}, 24px)` }}
      >
        <span className="timeline-corner" />
        {Array.from({ length: count }, (_, f) => (
          <button
            key={doc.frames?.[f].id ?? f}
            type="button"
            className={`timeline-frame${f === shown ? ' is-active' : ''}${isSelected(f) ? ' is-picked' : ''}${
              f === dragged ? ' is-dragged' : ''
            }`}
            aria-pressed={isSelected(f) || f === shown}
            draggable
            data-tip={t('timeline.frame', { n: f + 1, ms: doc.frames?.[f].duration ?? 0 })}
            onClick={(e) => pickFrame(e, f)}
            onContextMenu={(e) => (e.preventDefault(), frameMenu(e.currentTarget, f))}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move';
              setDragged(f);
            }}
            onDragOver={(e) => dragged !== null && e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (dragged !== null) editor.moveFrame(dragged, f);
              setDragged(null);
            }}
            onDragEnd={() => setDragged(null)}
          >
            {f + 1}
          </button>
        ))}
        {rows.map(({ layer, index }) => (
          <div key={layer.id} className="timeline-row" role="row">
            <span className={`timeline-name${index === doc.activeLayer ? ' is-active' : ''}`}>
              {layer.name}
            </span>
            {drawn[index].map((has, f) => (
              <button
                key={f}
                type="button"
                className={`timeline-cel${f === shown || isSelected(f) ? ' in-frame' : ''}${
                  f === shown && index === doc.activeLayer ? ' is-active' : ''
                }`}
                aria-label={`${layer.name}, ${t('timeline.frame', { n: f + 1, ms: doc.frames?.[f].duration ?? 0 })}`}
                onClick={() => {
                  pause();
                  editor.setFrame(f);
                  editor.setActiveLayer(index);
                }}
              >
                <span className={has ? 'timeline-dot' : 'timeline-dot is-empty'} />
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
