import { useRef } from 'react';
import { ColorChips } from '../components/ColorChips';
import { MY_PALETTE } from '../../engine/editor';
import { ColorRow } from './ColorRow';
import { EffectsSection } from './EffectsSection';
import { alpha, opaque, pack, toCss, toHex } from '../../engine/color';
import { BLEND_MODE_GROUPS } from '../../engine/composite';
import type { GroupBlendMode } from '../../engine/groups';
import { hasBackground, isBoard, isEmptyBoard, MAX_SIZE } from '../../engine/document';
import { frameCount } from '../../engine/frames';
import { exportableLayers } from '../../engine/export/layers';
import { DEFAULT_LIGHT, LIGHT_HEIGHT } from '../../engine/light';
import { PALETTE_PRESETS, presetColors, sortByLightness } from '../../engine/palette';
import { uniqueColors } from '../../engine/region';
import { useT } from '../../i18n';
import { useActions } from '../ActionsContext';
import { useEditor, useEditorState } from '../EditorContext';
import { Checkbox } from '../components/Checkbox';
import { IconButton } from '../components/IconButton';
import { SelectField } from '../components/SelectField';
import { LightStage } from '../components/LightStage';
import { openMenu, type MenuItem } from '../components/Menu';
import { Icon } from '../components/Icon';
import { NumberField } from '../components/NumberField';
import { PaletteGrid } from '../components/PaletteGrid';
import { openSection, Row, Section } from '../components/Section';
import {
  openAdjust,
  openDialog,
  PNG_EXPORT_SIZES,
  toast,
  uiStore,
  type PngExportSize,
  type UiState,
} from '../uiStore';
import type { ExportFormat } from '../actions';
import { copyText } from '../../io/clipboard';
import { ExportPreview } from './ExportPreview';

const PIXEL_SIZES = [1, 2, 4, 8, 16, 32];
const MAX_SHEET_MARGIN = 512;

/** The exported pixel size, from 1× to 32×, across the panel (each button says what it does). */
function PixelSizes() {
  const t = useT();
  const editor = useEditor();
  const render = useEditorState((s) => s.doc.render);
  return (
    <div className="segmented" role="group" aria-label={t('render.pixelSizeHint')}>
      {PIXEL_SIZES.map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={render.pixelSize === s}
          data-tip={t('render.scaleTip', { size: s })}
          onClick={() => editor.setRender({ pixelSize: s })}
        >
          {s}×
        </button>
      ))}
    </div>
  );
}

function PaletteSection() {
  const t = useT();
  const editor = useEditor();
  const actions = useActions();
  const palette = useEditorState((s) => s.palette);
  const myPalettes = useEditorState((s) => s.myPalettes);
  const mine = palette.key.startsWith(MY_PALETTE)
    ? myPalettes.find((m) => MY_PALETTE + m.id === palette.key)
    : undefined;
  const hidden = uiStore.use((s) => s.hiddenPalettes);
  const primary = useEditorState((s) => s.primary);
  const secondary = useEditorState((s) => s.secondary);
  return (
    <Section
      id="colors"
      title={t('section.colors')}
      aside={
        <>
          {/* The palettes with their colors, not just their names. */}
          <button
            type="button"
            className="select-plain palette-picker"
            aria-haspopup="menu"
            aria-label={t('palette.preset')}
            data-tip={t('palette.preset')}
            onClick={(e) => {
              const presetItem = (key: string) => {
                const colors = presetColors(key);
                return {
                  label: PALETTE_PRESETS[key].name,
                  shortcut: String(colors.length),
                  checked: key === palette.key,
                  swatches: colors.map(toCss),
                  onSelect: () => editor.setPalettePreset(key),
                };
              };
              const drawing = sortByLightness(uniqueColors(editor.flatten({ includeBackground: false })));
              const current = palette.key in PALETTE_PRESETS ? [presetItem(palette.key)] : [];
              // The file's palettes first, the one in use on top; then the other presets.
              openMenu(e.currentTarget, [
                ...current,
                {
                  label: t('palette.drawing'),
                  shortcut: String(drawing.length),
                  checked: palette.key === 'drawing',
                  swatches: drawing.slice(0, 32).map(toCss),
                  onSelect: () => editor.setPalettePreset('drawing'),
                },
                ...(palette.custom
                  ? [
                      {
                        label: t('palette.custom'),
                        shortcut: String(palette.custom.length),
                        checked: palette.key === 'custom',
                        swatches: palette.custom.map(toCss),
                        onSelect: () => editor.setPalettePreset('custom'),
                      },
                    ]
                  : []),
                // The user's own palettes, from every file: picking one copies it into this one.
                ...(myPalettes.length ? (['-'] as const) : []),
                ...myPalettes.map((m) => ({
                  label: m.name,
                  shortcut: String(m.colors.length),
                  checked: palette.key === MY_PALETTE + m.id,
                  swatches: m.colors.map(toCss),
                  onSelect: () => editor.useMyPalette(m.id),
                })),
                '-',
                ...Object.keys(PALETTE_PRESETS)
                  .filter((key) => key !== palette.key && !hidden.includes(key))
                  .map(presetItem),
                '-',
                { label: t('palette.manage'), onSelect: () => openDialog({ type: 'paletteManager' }) },
              ]);
            }}
          >
            <span className="truncate">
              {mine
                ? mine.name
                : palette.key === 'drawing'
                  ? t('palette.drawing')
                  : (PALETTE_PRESETS[palette.key]?.name ?? t('palette.custom'))}
            </span>
            <span className="caret">▾</span>
          </button>
          <IconButton
            icon="more"
            label={t('palette.actions')}
            aria-haspopup="menu"
            onClick={(e) =>
              openMenu(e.currentTarget, [
                // Only the action that applies: add the primary color, or remove it if it's there.
                palette.colors.includes(opaque(primary))
                  ? { label: t('palette.remove'), onSelect: () => editor.removeFromPalette() }
                  : { label: t('palette.add'), onSelect: () => editor.addToPalette() },
                { label: t('palette.ramp'), onSelect: () => editor.addRamp() },
                {
                  label: t('palette.sort'),
                  // Drawing colors are sorted already.
                  disabled: palette.key === 'drawing',
                  onSelect: () => editor.sortPalette(),
                },
                '-',
                { label: t('palette.fromDrawing'), onSelect: () => editor.paletteFromDrawing() },
                { label: t('palette.openFile'), onSelect: () => void actions.importPalette() },
                { label: t('palette.paste'), onSelect: () => openDialog({ type: 'paletteImport' }) },
                '-',
                { label: t('palette.manage'), onSelect: () => openDialog({ type: 'paletteManager' }) },
                '-',
                { label: t('palette.exportHex'), onSelect: () => void actions.exportPalette('hex') },
                { label: t('palette.exportGpl'), onSelect: () => void actions.exportPalette('gpl') },
                { label: t('palette.exportPng'), onSelect: () => void actions.exportPalette('png') },
              ])
            }
          />
        </>
      }
    >
      {/* The two colors on the left, like Photoshop, the palette next to them. */}
      <div className="colors-row">
        <ColorChips />
        <div className="colors-palette">
          {palette.key === 'drawing' && !palette.colors.length && (
            <p className="hint">{t('palette.drawingEmpty')}</p>
          )}
          <PaletteGrid
            colors={palette.colors}
            primary={primary}
            secondary={secondary}
            onPick={(c, second) => editor.setColor(second ? 'secondary' : 'primary', c)}
            onMove={(from, to) => editor.movePaletteColor(from, to)}
            trailing={
              // The current color into the palette: a + after the last swatch.
              <button
                type="button"
                className="swatch-add"
                disabled={!alpha(primary) || palette.colors.includes(opaque(primary))}
                aria-label={t('palette.addColor', { hex: toHex(primary).slice(1).toUpperCase() })}
                data-tip={
                  palette.colors.includes(opaque(primary))
                    ? t('palette.inPaletteAlready')
                    : t('palette.addColor', { hex: toHex(primary).slice(1).toUpperCase() })
                }
                onClick={() => editor.addToPalette()}
              >
                <Icon name="plus" size={12} />
              </button>
            }
            menu={(c) => {
              const hex = toHex(c).slice(1).toUpperCase();
              return [
                { label: t('swatch.secondary'), onSelect: () => editor.setColor('secondary', c) },
                '-',
                {
                  label: t('swatch.replace'),
                  disabled: !alpha(primary) || opaque(primary) === c,
                  onSelect: () => toast(t('toast.colorReplaced', { count: editor.replaceColor(c, primary) })),
                },
                {
                  label: t('swatch.copyHex', { hex }),
                  onSelect: () => void copyText(hex).then((ok) => ok && toast(t('toast.hexCopied', { hex }))),
                },
                '-',
                { label: t('swatch.remove'), onSelect: () => editor.removeFromPalette(c) },
              ];
            }}
          />
        </div>
      </div>
    </Section>
  );
}

/** The selected reference image, in the place of the layer's settings. */
function ReferenceSection() {
  const t = useT();
  const editor = useEditor();
  const actions = useActions();
  const reference = useEditorState((s) => s.doc.reference);
  if (!reference) return null;
  return (
    <Section
      id="layer"
      title={t('section.layer')}
      aside={
        <>
          <span className="muted">{t('reference.title')}</span>
          {/* Removed with an Undo in the toast, like a layer. */}
          <IconButton
            icon="trash"
            className="icon-btn is-danger"
            label={t('reference.remove')}
            shortcut="Del"
            onClick={() => actions.removeReference()}
          />
        </>
      }
    >
      <div className="two-columns">
        <NumberField
          slider
          value={Math.round(reference.opacity * 100)}
          min={0}
          max={100}
          label="◐"
          suffix="%"
          ariaLabel={t('common.opacity')}
          scrubHint={t('common.dragToAdjust')}
          sensitivity={2}
          onChange={(v, final) => editor.updateReference({ opacity: v / 100 }, final)}
        />
        <button
          type="button"
          className="btn"
          onClick={() => editor.updateReference({ visible: !reference.visible })}
        >
          {reference.visible ? t('layer.hide') : t('layer.show')}
        </button>
      </div>
      <p className="muted section-note">{t('reference.hint')}</p>
    </Section>
  );
}

/** A group selected in the Layers panel: its blend mode (pass-through by default) and opacity. */
function GroupSection({ id }: { id: string }) {
  const t = useT();
  const editor = useEditor();
  const group = useEditorState((s) => s.doc.groups?.find((g) => g.id === id));
  useEditorState((s) => s.revision);
  if (!group) return null;
  return (
    <Section
      id="layer"
      title={t('group.title')}
      aside={
        <>
          <span className="muted truncate">{group.name}</span>
          <IconButton
            icon={group.visible ? 'eye' : 'eyeOff'}
            label={group.visible ? t('layer.hide') : t('layer.show')}
            onClick={() => editor.setGroupVisible(id, !group.visible)}
          />
        </>
      }
    >
      <div className="two-columns">
        {/* Hovering a mode shows it on the canvas; only a click keeps it. */}
        <button
          type="button"
          className="field field-menu"
          aria-haspopup="menu"
          aria-label={t('blend.mode')}
          data-tip={t('blend.mode')}
          onClick={(e) => {
            const item = (m: GroupBlendMode): MenuItem => ({
              label: t(`blend.${m}`),
              checked: (group.blendMode ?? 'pass-through') === m,
              onHover: () => editor.previewGroupBlendMode(id, m),
              onSelect: () => editor.setGroupBlendMode(id, m),
            });
            openMenu(
              e.currentTarget,
              [
                item('pass-through'),
                ...BLEND_MODE_GROUPS.flatMap((modes): MenuItem[] => ['-', ...modes.map(item)]),
              ],
              {
                onHoverEnd: () => editor.previewGroupBlendMode(id, null),
                onClose: () => editor.endBlendPreview(),
              },
            );
          }}
        >
          <span className="truncate">{t(`blend.${group.blendMode ?? 'pass-through'}`)}</span>
          <Icon name="caret" size={12} />
        </button>
        <NumberField
          slider
          value={Math.round(group.opacity * 100)}
          min={0}
          max={100}
          label="◐"
          suffix="%"
          ariaLabel={t('common.opacity')}
          scrubHint={t('common.dragToAdjust')}
          sensitivity={2}
          onChange={(v, final) => editor.setGroupOpacity(id, v / 100, final)}
        />
      </div>
    </Section>
  );
}

function LayerSection() {
  const t = useT();
  const editor = useEditor();
  const layer = useEditorState((s) => s.doc.layers[s.doc.activeLayer]);
  const index = useEditorState((s) => s.doc.activeLayer);
  const referenceSelected = useEditorState((s) => s.referenceSelected);
  const selectedGroup = useEditorState((s) => s.selectedGroup);
  const adjusting = uiStore.use((s) => s.adjust);
  useEditorState((s) => s.revision);
  if (referenceSelected) return <ReferenceSection />;
  if (selectedGroup) return <GroupSection id={selectedGroup} />;
  return (
    <Section
      id="layer"
      title={t('section.layer')}
      aside={
        <>
          <span className="muted truncate">{layer.name}</span>
          <IconButton
            icon={layer.visible ? 'eye' : 'eyeOff'}
            label={layer.visible ? t('layer.hide') : t('layer.show')}
            onClick={() => editor.setLayerVisible(index, !layer.visible)}
          />
          {/* A second click closes the panel, like the × in it. */}
          <IconButton
            icon="panel"
            label={t('adjust.open')}
            pressed={adjusting}
            onClick={() => (adjusting ? uiStore.set({ adjust: false }) : openAdjust('layer'))}
          />
        </>
      }
    >
      <div className="two-columns">
        {/* Hovering a mode shows it on the canvas; only a click keeps it. */}
        <button
          type="button"
          className="field field-menu"
          aria-haspopup="menu"
          aria-label={t('blend.mode')}
          data-tip={t('blend.mode')}
          onClick={(e) =>
            openMenu(
              e.currentTarget,
              BLEND_MODE_GROUPS.flatMap((group, i): MenuItem[] => [
                ...(i > 0 ? (['-'] as const) : []),
                ...group.map((mode) => ({
                  label: t(`blend.${mode}`),
                  checked: (layer.blendMode ?? 'normal') === mode,
                  onHover: () => editor.previewLayerBlendMode(mode),
                  onSelect: () => editor.setLayerBlendMode(mode),
                })),
              ]),
              {
                onHoverEnd: () => editor.previewLayerBlendMode(null),
                onClose: () => editor.endBlendPreview(),
              },
            )
          }
        >
          <span className="truncate">{t(`blend.${layer.blendMode ?? 'normal'}`)}</span>
          <Icon name="caret" size={12} />
        </button>
        <NumberField
          slider
          value={Math.round(layer.opacity * 100)}
          min={0}
          max={100}
          label="◐"
          suffix="%"
          ariaLabel={t('common.opacity')}
          scrubHint={t('common.dragToAdjust')}
          sensitivity={2}
          onChange={(v, final) => editor.setLayerOpacity(v / 100, final)}
        />
      </div>
    </Section>
  );
}

function CanvasSection() {
  const t = useT();
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const isoGrid = useEditorState((s) => s.doc.isoGrid);
  const isoGridVertical = useEditorState((s) => s.doc.isoGridVertical);
  useEditorState((s) => s.revision);
  const hasBg = doc.background !== 0;
  const scrubbingBackground = useRef(false);
  return (
    <Section
      id="canvas"
      title={t('section.canvas')}
      info={t('canvas.resizeHint')}
      aside={<IconButton icon="plus" label={t('file.new')} onClick={() => openDialog({ type: 'newFile' })} />}
    >
      <div className="canvas-size-row">
        <NumberField
          value={doc.width}
          min={1}
          max={MAX_SIZE}
          label="W"
          ariaLabel={t('canvas.width')}
          sensitivity={3}
          onChange={(v, final) => final && editor.resize(v, doc.height)}
        />
        <NumberField
          value={doc.height}
          min={1}
          max={MAX_SIZE}
          label="H"
          ariaLabel={t('canvas.height')}
          sensitivity={3}
          onChange={(v, final) => final && editor.resize(doc.width, v)}
        />
        <IconButton icon="crop" label={t('resize.open')} onClick={() => openDialog({ type: 'canvasSize' })} />
      </div>
      {/* The gap is part of the drawing's look: shown on the canvas, used by exports. In px at the export size. */}
      <Row label={t('render.gap')}>
        <NumberField
          value={doc.render.gap}
          min={0}
          max={64}
          label="⇔"
          suffix={t('canvas.gapAt', { size: doc.render.pixelSize })}
          ariaLabel={t('render.gap')}
          scrubHint={t('common.dragToAdjust')}
          sensitivity={6}
          onChange={(v) => editor.setRender({ gap: v })}
        />
      </Row>
      {/* Saved with the file: an isometric drawing keeps its grid, and tools snap to it. */}
      <Checkbox checked={!!isoGrid} onChange={() => editor.toggleIsoGrid()} label={t('display.isoGrid')} />
      {isoGrid && (
        // The diamonds' width; they're half as tall, the 2:1 of pixel art.
        <Row label={t('display.isoCell')}>
          <NumberField
            value={isoGrid}
            min={4}
            max={256}
            label="↔"
            suffix="px"
            ariaLabel={t('display.isoCell')}
            scrubHint={t('common.dragToAdjust')}
            onChange={(v) => editor.setIsoGrid(v)}
          />
        </Row>
      )}
      {isoGrid && (
        <Checkbox
          checked={!!isoGridVertical}
          onChange={(v) => editor.setIsoGridVertical(v)}
          label={t('display.isoVertical')}
        />
      )}
      {/* The eye and the minus sit by the name, where the + was, so the row keeps room for the color
          and its opacity: with a finger's bigger buttons, four didn't fit in the panel. */}
      <div className="subsection-title">
        <span>{t('canvas.background')}</span>
        {hasBg ? (
          <span className="subsection-actions">
            <IconButton
              icon={doc.backgroundVisible ? 'eye' : 'eyeOff'}
              label={doc.backgroundVisible ? t('canvas.hideBackground') : t('canvas.showBackground')}
              onClick={() => editor.setBackground(doc.background, !doc.backgroundVisible)}
            />
            <IconButton
              icon="minus"
              label={t('canvas.removeBackground')}
              onClick={() => {
                if (uiStore.get().picker?.slot === 'background') uiStore.set({ picker: null });
                editor.setBackground(0, true);
              }}
            />
          </span>
        ) : (
          <IconButton
            icon="plus"
            label={t('canvas.addBackground')}
            onClick={(e) => {
              const secondary = editor.getState().secondary;
              editor.setBackground(alpha(secondary) ? secondary : pack(255, 255, 255), true);
              uiStore.set({
                picker: { slot: 'background', top: e.currentTarget.getBoundingClientRect().top },
              });
            }}
          />
        )}
      </div>
      {hasBg && (
        <ColorRow
          slot="background"
          color={doc.background}
          dimmed={!doc.backgroundVisible}
          onChange={(c, done = true) => {
            // One undo step per gesture: the first change records it, the rest of a scrub previews.
            if (!scrubbingBackground.current) editor.setBackground(c, doc.backgroundVisible);
            else editor.previewBackground(c);
            scrubbingBackground.current = !done;
          }}
        />
      )}
    </Section>
  );
}

/** The board's light, a guide to shade by: set on a small stage, shown over the canvas. */
function LightSection() {
  const t = useT();
  const editor = useEditor();
  const light = useEditorState((s) => s.doc.light);
  // The active layer has no shadow following the light yet: one click adds it.
  const followed = useEditorState((s) =>
    s.doc.layers[s.doc.activeLayer]?.effects?.some((e) => e.type === 'shadow' && e.followLight),
  );
  useEditorState((s) => s.revision);
  return (
    <Section
      id="light"
      empty={!light}
      title={t('section.light')}
      badge={t('common.beta')}
      info={t('light.info')}
      aside={
        light ? (
          <IconButton icon="minus" label={t('light.remove')} onClick={() => editor.setLight(null)} />
        ) : (
          <IconButton
            icon="plus"
            label={t('light.add')}
            onClick={() => {
              editor.setLight(DEFAULT_LIGHT);
              openSection('light');
            }}
          />
        )
      }
    >
      {light && (
        <>
          <LightStage light={light} onChange={(l, final) => editor.setLight(l, final)} />
          <div className="two-columns">
            <NumberField
              value={light.angle}
              min={0}
              max={359}
              label="∠"
              suffix="°"
              ariaLabel={t('light.angle')}
              scrubHint={t('common.dragToAdjust')}
              onChange={(v, final) => editor.setLight({ ...light, angle: v }, final)}
            />
            <NumberField
              value={light.height}
              min={LIGHT_HEIGHT.min}
              max={LIGHT_HEIGHT.max}
              label="↑"
              suffix="°"
              ariaLabel={t('light.heightField')}
              scrubHint={t('common.dragToAdjust')}
              onChange={(v, final) => editor.setLight({ ...light, height: v }, final)}
            />
          </div>
          <Checkbox
            checked={light.direction}
            onChange={(v) => editor.setLight({ ...light, direction: v })}
            label={t('light.direction')}
          />
          {!followed && (
            <button
              type="button"
              className="btn btn-wide"
              onClick={() => editor.addEffect('shadow', { followLight: true })}
            >
              {t('light.addShadow')}
            </button>
          )}
        </>
      )}
    </Section>
  );
}

/** The display options (grid, tile preview, symmetry, rulers, isometric grid), in the top bar's popover. */
export function DisplayOptions() {
  const t = useT();
  const editor = useEditor();
  const view = useEditorState((s) => s.view);
  return (
    <>
      <Checkbox checked={view.grid} onChange={(v) => editor.setView('grid', v)} label={t('display.grid')} />
      {view.grid && (
        // What the unique-tile count counts by: 8 by default, the Game Boy's tile size.
        <Row label={t('display.gridSize')}>
          <NumberField
            value={view.gridSize}
            min={1}
            max={64}
            label="#"
            ariaLabel={t('display.gridSize')}
            scrubHint={t('common.dragToAdjust')}
            sensitivity={1}
            onChange={(v) => editor.setView('gridSize', Math.max(1, Math.round(v)))}
          />
        </Row>
      )}
      <Checkbox checked={view.tile} onChange={(v) => editor.setView('tile', v)} label={t('display.tile')} />
      {view.tile && (
        // How visible the copies are: 100% shows the pattern as it will repeat.
        <Row label={t('display.tileOpacity')}>
          <NumberField
            slider
            value={Math.round(view.tileOpacity * 100)}
            min={0}
            max={100}
            label="◐"
            suffix="%"
            ariaLabel={t('display.tileOpacity')}
            scrubHint={t('common.dragToAdjust')}
            sensitivity={2}
            onChange={(v) => editor.setView('tileOpacity', v / 100)}
          />
        </Row>
      )}
      <Checkbox
        checked={view.rulers}
        onChange={(v) => editor.setView('rulers', v)}
        label={t('display.rulers')}
      />
      {view.rulers && <p className="muted section-note">{t('display.rulersHint')}</p>}
    </>
  );
}

/** Tileset export: the tiles' size (square by default, like most tilesets) and what's left out. */
function TilesetOptions() {
  const t = useT();
  const w = uiStore.use((s) => s.exportTileWidth);
  const h = uiStore.use((s) => s.exportTileHeight);
  const drop = uiStore.use((s) => s.exportTileDrop);
  const side = (key: 'exportTileWidth' | 'exportTileHeight', value: number, label: string) => (
    <NumberField
      value={value}
      min={1}
      max={512}
      label={label}
      suffix="px"
      ariaLabel={t(key === 'exportTileWidth' ? 'export.tileWidth' : 'export.tileHeight')}
      scrubHint={t('common.dragToAdjust')}
      onChange={(v) => uiStore.set({ [key]: v } as Partial<UiState>)}
    />
  );
  return (
    <>
      {/* The whole width, like the canvas's size: in a labeled row, the numbers didn't fit. */}
      <div className="two-columns">
        {side('exportTileWidth', w, 'W')}
        {side('exportTileHeight', h, 'H')}
      </div>
      <Checkbox
        checked={drop}
        onChange={(v) => uiStore.set({ exportTileDrop: v })}
        label={t('export.tileDrop')}
      />
      <p className="hint">{t('export.tilesetHint')}</p>
    </>
  );
}

/** Layers + sprite sheet export: how many layers go on a row of the sheet (all of them by default). */
function LayerSheetOptions() {
  const t = useT();
  const doc = useEditorState((s) => s.doc);
  useEditorState((s) => s.revision);
  const columns = uiStore.use((s) => s.exportSheetColumns);
  const count = exportableLayers(doc).length;
  if (count < 2) return null;
  return (
    <Row label={t('export.columns')}>
      <NumberField
        value={Math.min(columns ?? count, count)}
        min={1}
        max={count}
        ariaLabel={t('export.columns')}
        scrubHint={t('common.dragToAdjust')}
        onChange={(v) => uiStore.set({ exportSheetColumns: v >= count ? null : v })}
      />
    </Row>
  );
}

/** Animation frames + sprite sheet: how many frames go on a row. */
function FrameSheetOptions() {
  const t = useT();
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);

  useEditorState((s) => s.revision);

  const boardCount = useEditorState((s) => s.boards.length);
  const allBoards = uiStore.use((s) => s.exportAllBoards);
  const columns = uiStore.use((s) => s.exportSheetColumns);

  const boards = editor.fileBoards();

  const count =
    allBoards && boardCount > 1
      ? Math.max(frameCount(doc), ...boards.map((board) => frameCount(board)))
      : frameCount(doc);

  if (count < 2) return null;

  return (
    <Row label={t('export.columns')}>
      <NumberField
        value={Math.min(columns ?? count, count)}
        min={1}
        max={count}
        ariaLabel={t('export.columns')}
        scrubHint={t('common.dragToAdjust')}
        onChange={(v) => uiStore.set({ exportSheetColumns: v >= count ? null : v })}
      />
    </Row>
  );
}

/** Layout controls shared by layer and frame sheets, including one-item sheets. */
function SheetLayoutOptions() {
  const t = useT();
  const spacing = uiStore.use((s) => s.exportSheetSpacing);
  const padding = uiStore.use((s) => s.exportSheetPadding);
  const powerOfTwo = uiStore.use((s) => s.exportSheetPowerOfTwo);
  return (
    <>
      <Row label={t('export.sheetSpacing')}>
        <NumberField
          value={spacing}
          min={0}
          max={MAX_SHEET_MARGIN}
          suffix="px"
          ariaLabel={t('export.sheetSpacing')}
          scrubHint={t('common.dragToAdjust')}
          onChange={(v) => uiStore.set({ exportSheetSpacing: v })}
        />
      </Row>
      <Row label={t('export.sheetPadding')}>
        <NumberField
          value={padding}
          min={0}
          max={MAX_SHEET_MARGIN}
          suffix="px"
          ariaLabel={t('export.sheetPadding')}
          scrubHint={t('common.dragToAdjust')}
          onChange={(v) => uiStore.set({ exportSheetPadding: v })}
        />
      </Row>
      <Checkbox
        checked={powerOfTwo}
        onChange={(v) => uiStore.set({ exportSheetPowerOfTwo: v })}
        label={t('export.sheetPowerOfTwo')}
      />
    </>
  );
}

function exportExtension(format: ExportFormat, everyBoard: boolean): string {
  if (
    format === 'tileset' ||
    format === 'layers' ||
    format === 'sequence' ||
    format === 'frames' ||
    everyBoard
  ) {
    return 'zip';
  }
  if (format === 'lottie') return 'json';
  if (format === 'animated-svg') return 'svg';
  return format;
}

function togglePngExportSize(size: PngExportSize, checked: boolean): void {
  uiStore.set((state) => {
    const { exportPngSizes } = state;

    const sizes = checked
      ? [...exportPngSizes, size]
      : exportPngSizes.filter((selectedSize) => selectedSize !== size);

    // At least one size must stay selected
    if (!sizes.length) return {};

    // Smallest first
    sizes.sort((a, b) => a - b);

    return { exportPngSizes: sizes };
  });
}

/** The export's options and buttons, in the Export dialog (the top bar's Export button). */
export function ExportOptions() {
  const t = useT();
  const actions = useActions();
  const doc = useEditorState((s) => s.doc);
  useEditorState((s) => s.revision);
  const format = uiStore.use((s) => s.exportFormat);
  const multiplePngSizes = uiStore.use((s) => s.exportPngMultipleSizes);
  const pngSizes = uiStore.use((s) => s.exportPngSizes);
  const exportingMultiplePngSizes = format === 'png' && multiplePngSizes;
  const onlyLayer = uiStore.use((s) => s.exportActiveLayer && s.exportFormat !== 'layers');
  const includeBackground = uiStore.use((s) => s.exportBackground);
  const boardCount = useEditorState((s) => s.boards.length);
  const allBoards = uiStore.use((s) => s.exportAllBoards);
  const everyBoard = allBoards && boardCount > 1 && format !== 'layers' && !exportingMultiplePngSizes;
  const editor = useEditor();
  return (
    // Like Figma's: the file's preview, its pixel size, format and buttons.
    <div className="export-options">
      {exportingMultiplePngSizes ? (
        <p className="hint">{t('export.multipleSizesHint')}</p>
      ) : (
        <ExportPreview />
      )}
      {/* Tiles are always at 1×: a game engine scales them itself. */}
      {format !== 'tileset' && !exportingMultiplePngSizes && <PixelSizes />}

      <Row label={t('export.name')}>
        <label className="field">
          <input
            key={doc.id}
            defaultValue={doc.name}
            aria-label={t('export.name')}
            spellCheck={false}
            onBlur={(e) => editor.renameBoard(doc.id, e.currentTarget.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') {
                e.currentTarget.value = doc.name;
                e.currentTarget.blur();
              }
            }}
          />
          <span className="field-suffix">
            {exportExtension(format, everyBoard || exportingMultiplePngSizes)}
          </span>
        </label>
      </Row>
      <Row label={t('export.format')}>
        <SelectField
          label={t('export.format')}
          value={format}
          options={[
            { value: 'png', label: 'PNG' },
            { value: 'gif', label: 'GIF' },
            { value: 'animated-svg', label: t('export.animatedSvg') },
            { value: 'lottie', label: 'Lottie' },
            { value: 'sequence', label: t('export.sequence') },
            { value: 'svg', label: 'SVG' },
            { value: 'aseprite', label: 'Aseprite' },
            { value: 'tileset', label: t('export.tileset') },
            { value: 'layers', label: t('export.layers') },
            { value: 'frames', label: t('export.frames') },
          ]}
          onChange={(v: ExportFormat) => uiStore.set({ exportFormat: v })}
        />
      </Row>

      {format === 'png' && (
        <>
          <Checkbox
            checked={multiplePngSizes}
            onChange={(v) => uiStore.set({ exportPngMultipleSizes: v })}
            label={t('export.multipleSizes')}
          />

          {multiplePngSizes && (
            <div className="two-columns" role="group" aria-label={t('export.multipleSizes')}>
              {PNG_EXPORT_SIZES.map((size) => (
                <Checkbox
                  key={size}
                  checked={pngSizes.includes(size)}
                  onChange={(checked) => togglePngExportSize(size, checked)}
                  label={`${size} × ${size}`}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* A file of several boards: every board at once, one file each in a .zip. */}
      {boardCount > 1 && format !== 'tileset' && format !== 'layers' && !exportingMultiplePngSizes && (
        <Checkbox
          checked={allBoards}
          onChange={(v) => uiStore.set({ exportAllBoards: v })}
          label={t('export.allBoards', { count: boardCount })}
        />
      )}
      {/* Aseprite keeps every layer, as layers: that's what it's for. */}
      {format !== 'aseprite' && format !== 'layers' && !everyBoard && (
        <Checkbox
          checked={onlyLayer}
          onChange={(v) => uiStore.set({ exportActiveLayer: v })}
          label={t('export.activeLayerOnly')}
        />
      )}
      {format === 'aseprite' && <p className="hint">{t('export.asepriteHint')}</p>}
      {format === 'animated-svg' && <p className="hint">{t('export.animatedSvgHint')}</p>}
      {format === 'sequence' && <p className="hint">{t('export.sequenceHint')}</p>}
      {format === 'layers' && <LayerSheetOptions />}
      {format === 'layers' && <p className="hint">{t('export.layersHint')}</p>}
      {format === 'frames' && <FrameSheetOptions />}
      {(format === 'frames' || format === 'layers') && <SheetLayoutOptions />}
      {format === 'frames' && <p className="hint">{t('export.framesHint')}</p>}
      {format === 'tileset' && <TilesetOptions />}
      {/* Tiles stay transparent: the background is the game's. */}
      {hasBackground(doc) &&
        format !== 'tileset' &&
        format !== 'layers' &&
        (!onlyLayer || format === 'aseprite') && (
          <Checkbox
            checked={includeBackground}
            onChange={(v) => uiStore.set({ exportBackground: v })}
            label={t('export.includeBackground')}
          />
        )}
      <button
        type="button"
        className="btn btn-primary btn-wide"
        onClick={() => {
          if (exportingMultiplePngSizes) void actions.exportPngAtSizes(pngSizes, onlyLayer);
          else if (format === 'layers') void actions.exportLayers();
          else if (everyBoard && format !== 'tileset') void actions.exportAllBoards(format);
          else void actions.exportImage(format, onlyLayer && format !== 'aseprite');
        }}
      >
        {t('export.button')}
      </button>
      <div className="two-columns">
        <button
          type="button"
          className="btn"
          data-tip={t('export.copySvgHint')}
          data-kbd="Ctrl+Shift+C"
          onClick={() => void actions.copySvg(onlyLayer)}
        >
          {t('export.copySvg')}
        </button>
        <button
          type="button"
          className="btn"
          data-tip={t('export.copyPngHint')}
          onClick={() => void actions.copyPng(onlyLayer)}
        >
          {t('export.copyPng')}
        </button>
      </div>
    </div>
  );
}

export function RightPanel() {
  const t = useT();
  // Only what depends on the selection, like Figma: the display and the export are in the top bar.
  // A file with no board: only its colors. Layers outside the boards: their layer's settings.
  const noBoard = useEditorState((s) => isEmptyBoard(s.doc));
  const board = useEditorState((s) => isBoard(s.doc));
  return (
    <aside className="panel panel-right" aria-label={t('panel.right')}>
      {/* On a phone the panel is a sheet, with its name and a way to close it. */}
      <div className="panel-header sheet-header">
        <span className="panel-file truncate">{t('panel.right')}</span>
        <IconButton
          className="icon-btn sheet-close"
          icon="close"
          label={t('common.close')}
          onClick={() => uiStore.set({ sheet: null })}
        />
      </div>
      {board && <CanvasSection />}
      {board && <LightSection />}
      <PaletteSection />
      {!noBoard && <LayerSection />}
      {!noBoard && <EffectsSection />}
    </aside>
  );
}
