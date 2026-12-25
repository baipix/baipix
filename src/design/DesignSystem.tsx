import { useEffect, useState, type ReactNode } from 'react';
import { pack } from '../engine/color';
import { Editor } from '../engine/editor';
import { PaletteIndex, presetColors } from '../engine/palette';
import { EditorContext } from '../ui/EditorContext';
import { AnchorGrid, type Anchor } from '../ui/components/AnchorGrid';
import { LightStage } from '../ui/components/LightStage';
import { DEFAULT_LIGHT, type BoardLight } from '../engine/light';
import { GradientEditor } from '../ui/components/GradientEditor';
import { PaletteColorButton } from '../ui/components/PaletteColorButton';
import { ColorChips } from '../ui/components/ColorChips';
import { Checkbox } from '../ui/components/Checkbox';
import { Icon } from '../ui/components/Icon';
import { MenuHost, openMenu } from '../ui/components/Menu';
import { DitherSample } from '../ui/components/DitherSample';
import { StampThumb } from '../ui/components/StampThumb';
import { STAMP_COLLECTIONS } from '../engine/stampBrushes';
import { IconButton } from '../ui/components/IconButton';
import { NumberField } from '../ui/components/NumberField';
import { SelectField } from '../ui/components/SelectField';
import { PresetCard } from '../ui/components/PresetCard';
import { TEMPLATES } from '../ui/templates';
import { TEMPLATE_ART } from '../ui/templateArt';
import { Tooltips } from '../ui/components/Tooltips';
import { Thumbnail } from '../ui/components/Thumbnail';
import { ICONS, type IconName } from '../ui/icons';
import { ColorRow } from '../ui/panels/ColorRow';
import { SizeList } from '../ui/components/SizeList';
import { getTheme, setTheme, type ThemePreference } from '../ui/theme';
import { contrast } from './contrast';
import { download, LOGO_COLORS, logoPng, logoSvg } from './logo';
import { TOKENS, type Token } from './tokens';

const SECTIONS = [
  ['logo', 'Logo'],
  ['colors', 'Colors'],
  ['type', 'Type'],
  ['shapes', 'Shapes, shadows and sizes'],
  ['icons', 'Icons'],
  ['buttons', 'Buttons'],
  ['fields', 'Fields'],
  ['lists', 'Lists'],
  ['surfaces', 'Surfaces'],
  ['accessibility', 'Accessibility'],
] as const;

function Block({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="ds-block">
      <h2>{title}</h2>
      {intro && <p className="ds-intro">{intro}</p>}
      {children}
    </section>
  );
}

/** A component shown with a caption saying when to use it. */
/** A bare editor for specimens that read the editor's state (the gradient bar), with a 3-stop gradient. */
const gradientEditor = new Editor();
gradientEditor.setPalettePreset('sweetie16');
gradientEditor.setOption('gradientStops', [
  { at: 0, color: pack(26, 28, 44) },
  { at: 0.5, color: pack(239, 125, 87) },
  { at: 1, color: pack(255, 205, 117) },
]);

const stampDemoPalette = new PaletteIndex(presetColors('gameboy'));

/** Demo artwork for the recent-file thumbnail, using the existing sprite template. */
const menuDemoArt = TEMPLATE_ART.sprite;
const menuDemoWidth = menuDemoArt.rows[0].length;
const menuDemoHeight = menuDemoArt.rows.length;
const menuDemoPixels = new Uint32Array(menuDemoWidth * menuDemoHeight);

menuDemoArt.rows.forEach((row, y) => {
  [...row].forEach((char, x) => {
    const color = menuDemoArt.colors[char];

    if (!color) return;

    menuDemoPixels[y * menuDemoWidth + x] = pack(
      parseInt(color.slice(1, 3), 16),
      parseInt(color.slice(3, 5), 16),
      parseInt(color.slice(5, 7), 16),
    );
  });
});

function PaletteColorDemo() {
  const [color, setColor] = useState(pack(239, 125, 87));
  return <PaletteColorButton color={color} label="Outline color" onChange={(c) => setColor(c)} />;
}

function Specimen({
  label,
  use,
  wide = false,
  children,
}: {
  label: string;
  use: string;
  /** Takes the whole row, for something as wide as a window. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`ds-specimen${wide ? ' ds-wide' : ''}`}>
      <div className="ds-stage">{children}</div>
      <div className="ds-caption">
        <strong>{label}</strong>
        <span className="muted">{use}</span>
      </div>
    </div>
  );
}

function ThemeSwitch() {
  const [theme, set] = useState<ThemePreference>(getTheme());
  return (
    <div className="ds-theme" role="group" aria-label="Theme">
      {(['system', 'light', 'dark'] as const).map((t) => (
        <button
          key={t}
          type="button"
          className="btn"
          aria-pressed={theme === t}
          onClick={() => {
            setTheme(t);
            set(t);
          }}
        >
          {t[0].toUpperCase() + t.slice(1)}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ logo */

function LogoBlock() {
  return (
    <Block
      id="logo"
      title="Logo"
      intro="A pixel escaping a 2×2 block, drawn on an 8×8 grid of 3×3 squares. It's the only brand mark: the name is set next to it in Inter Bold."
    >
      <div className="ds-logo-row">
        <div className="ds-logo-tile is-light">
          <Icon name="logo" size={96} />
        </div>
        <div className="ds-logo-tile is-dark">
          <Icon name="logo" size={96} />
        </div>
        <div className="ds-logo-tile is-blue">
          <Icon name="logo" size={96} />
        </div>
        <div className="ds-logo-tile ds-lockup">
          <Icon name="logo" size={40} />
          <span>Baipix</span>
        </div>
      </div>
      <div className="ds-downloads">
        {LOGO_COLORS.map((c) => (
          <div key={c.id} className="ds-download">
            <span className="ds-download-swatch" style={{ background: c.color }} />
            <strong>{c.label}</strong>
            <button
              type="button"
              className="btn"
              onClick={() => download(`baipix-logo-${c.id}.svg`, logoSvg(c.color))}
            >
              SVG
            </button>
            {[64, 256, 1024].map((size) => (
              <button
                key={size}
                type="button"
                className="btn"
                onClick={() =>
                  void logoPng(c.color, size).then((b) => download(`baipix-logo-${c.id}-${size}.png`, b))
                }
              >
                PNG {size}
              </button>
            ))}
          </div>
        ))}
      </div>
      <ul className="ds-rules">
        <li>
          Scale it by multiples of 8 px (16, 24, 32…) so every square lands on whole pixels. 16 px is the
          smallest size.
        </li>
        <li>Keep at least one square (3/8 of its height) of empty space around it.</li>
        <li>Black on light backgrounds, white on dark ones, blue only on dark or neutral ones.</li>
        <li>Don't rotate, stretch, outline, add a shadow or gradient, or smooth its edges.</li>
      </ul>
    </Block>
  );
}

/* ------------------------------------------------------------------ colors */

function Swatch({ token }: { token: Token }) {
  return (
    <div className="ds-swatch">
      <div className="ds-swatch-pair">
        <span className="ds-chip" style={{ colorScheme: 'light', background: `var(${token.name})` }} />
        <span className="ds-chip" style={{ colorScheme: 'dark', background: `var(${token.name})` }} />
      </div>
      <code>{token.name}</code>
      <span className="muted ds-value">{token.value}</span>
    </div>
  );
}

function ColorsBlock() {
  const colors = TOKENS.filter((t) => t.kind === 'color');
  const groups = [...new Set(colors.map((t) => t.group))];
  return (
    <Block
      id="colors"
      title="Colors"
      intro={
        <>
          Every color lives in <code>tokens.css</code> (and the accent in <code>app.css</code>), written once
          for light and dark. Each chip shows the light value, then the dark one. This list is read from the
          stylesheets.
        </>
      }
    >
      {groups.map((g) => (
        <div key={g} className="ds-group">
          <h3>{g}</h3>
          <div className="ds-swatches">
            {colors
              .filter((t) => t.group === g)
              .map((t) => (
                <Swatch key={t.name} token={t} />
              ))}
          </div>
        </div>
      ))}
      <p className="ds-note">
        The interface stays neutral at rest, hovers included. Violet (<code>--glow</code>) is for what's
        selected or acted on: the selection, the active tool, the main button, focus, menus. Components are
        green (<code>--component</code>), so the two never get mixed up.
      </p>
    </Block>
  );
}

/* ------------------------------------------------------------------ type, shapes */

function TypeBlock() {
  return (
    <Block
      id="type"
      title="Type"
      intro="Inter everywhere, small and dense like a design tool. Numbers are tabular."
    >
      <div className="ds-type">
        <div style={{ font: '700 32px/40px var(--font)' }}>Welcome to Baipix · 32 Bold</div>
        <div style={{ font: '800 22px/28px var(--font)', letterSpacing: '-0.02em' }}>
          Drawings · 22 Extra bold, the files screen's title
        </div>
        <div style={{ font: '600 16px/24px var(--font)' }}>Drop your first pixel · 16 Semibold</div>
        <div style={{ font: '400 14px/22px var(--font)' }}>Body text on the home screen · 14 Regular</div>
        <div style={{ font: '600 11px/16px var(--font)' }}>Section title · 11 Semibold</div>
        <div style={{ font: '400 11px/16px var(--font)' }}>Interface text, labels, menus · 11 Regular</div>
        <div className="muted" style={{ font: '400 11px/16px var(--font)' }}>
          Muted text, hints, sizes · 11 Regular
        </div>
      </div>
    </Block>
  );
}

function ShapesBlock() {
  return (
    <Block
      id="shapes"
      title="Shapes, shadows and sizes"
      intro="Plain and precise, like a design tool: soft rounded corners and soft shadows. The pixel style is for the logo, the site and what people draw, not the interface."
    >
      <div className="ds-shapes">
        <Specimen label="Control" use="Fields, swatches, chips, thumbnails: --radius.">
          <span className="ds-control" />
        </Specimen>
        <Specimen label="Floating surface" use="Panels, menus, toasts, home cards: --radius-lg and --shadow.">
          <span className="ds-surface" />
        </Specimen>
        <Specimen label="Button" use="Text buttons: neutral, a light fill on hover.">
          <button type="button" className="btn">
            Button
          </button>
        </Specimen>
      </div>
      <SizesTable />
    </Block>
  );
}

/** A select field with a few choices, to try. */
function SelectDemo() {
  const [format, setFormat] = useState('png');
  return (
    <SelectField
      label="Format"
      value={format}
      options={[
        { value: 'png', label: 'PNG' },
        { value: 'gif', label: 'GIF' },
        { value: 'svg', label: 'SVG' },
      ]}
      onChange={setFormat}
    />
  );
}

/** The sizes of what gets clicked, read from the tokens: with a mouse, and on a touch screen. */
function SizesTable() {
  const value = (name: string) => TOKENS.find((t) => t.name === name)?.value ?? '';
  const rows = [
    ['--tool', 'A tool in the toolbar'],
    ['--icon-btn', 'An icon button'],
    ['--row', 'A row in a list: a layer, a board'],
    ['--menu-row', 'A row in a menu'],
    ['--control', 'A field, a text button, a select'],
    ['--check', 'The box of a checkbox'],
  ];
  const touch: Record<string, string> = { '--control': '36px', '--check': '18px' };
  return (
    <>
      <p className="ds-intro">
        What gets clicked has its size in a token. On a touch screen (<code>pointer: coarse</code>: a phone, a
        tablet, whatever the window's width) they grow: what's tapped on its own takes <code>--touch</code>,
        what a finger needs to land on, and fields and text buttons, which sit in rows with air around them, a
        little less. New targets use these tokens rather than a size of their own.
      </p>
      <p className="ds-intro">
        The layout follows the screen (<code>src/ui/layout.ts</code>). A phone, under 700 px of touch screen
        (or 820 px of window with a mouse): one bar of tools under the thumb and the panels as bottom sheets.
        A tablet, a wider touch screen: the tools in a rail down the left edge with Undo and Redo at its foot,
        the tool's options at the bottom; held upright, the panels are closed and open over the drawing from
        their buttons in the top bar, and the palette is a strip along the bottom. A computer: the toolbar at
        the bottom and both panels open.
      </p>
      <table className="ds-table">
        <thead>
          <tr>
            <th>Token</th>
            <th>For</th>
            <th>Mouse</th>
            <th>Touch</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, use]) => (
            <tr key={name}>
              <td>
                <code>{name}</code>
              </td>
              <td className="muted">{use}</td>
              <td>{value(name)}</td>
              <td>{touch[name] ?? value('--touch')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/* ------------------------------------------------------------------ icons */

function IconsBlock() {
  const names = Object.keys(ICONS) as IconName[];
  return (
    <Block
      id="icons"
      title="Icons"
      intro="Lucide (ISC), line icons on a 24 px box, plus a few drawn here in the same style. 16 px in the panels, 18 px in the toolbar, with a 1.75 stroke."
    >
      <div className="ds-icons">
        {names.map((n) => (
          <div key={n} className="ds-icon">
            <div className="ds-icon-sizes">
              <Icon name={n} size={12} />
              <Icon name={n} size={16} />
              <Icon name={n} size={18} />
            </div>
            <code>{n}</code>
          </div>
        ))}
      </div>
    </Block>
  );
}

/* ------------------------------------------------------------------ components */

function ButtonsBlock() {
  return (
    <Block id="buttons" title="Buttons" intro="Hover and press them to see their states.">
      <div className="ds-grid">
        <Specimen
          label="Button"
          use="Every action but the main one: a line around it, filled under the pointer (Import beside Create, Copy as SVG under Export)."
        >
          <button type="button" className="btn">
            Import
          </button>
          <button type="button" className="btn" disabled>
            Disabled
          </button>
        </Specimen>
        <Specimen
          label="Primary button"
          use="The one main action of a screen, a panel or a dialog. Violet; deeper hovered and pressed."
        >
          <button type="button" className="btn">
            Import
          </button>
          <button type="button" className="btn btn-primary">
            Create
          </button>
        </Specimen>
        <Specimen
          label="Danger button"
          use="An action that removes something permanently: red text, with a subtle red fill on hover."
        >
          <button type="button" className="btn is-danger" aria-label="Delete permanently">
            Delete
          </button>
          <button type="button" className="btn is-danger" disabled>
            Disabled
          </button>
        </Specimen>
        <Specimen
          label="Icon button"
          use="Compact actions with a tooltip. Always has a label for screen readers. In a tool's options, text adds a short name under the icon on a tablet, where there's no hover for the tooltip."
        >
          <IconButton icon="plus" label="New layer" />
          <IconButton icon="eye" label="Hide" />
          <IconButton icon="trash" label="Delete" />
          <IconButton icon="more" label="More" />
          <IconButton icon="logo" label="Main menu" caret />
        </Specimen>
        <Specimen
          label="More options"
          use="Less common on/off options of a bar, in a … menu. A blue dot says one of them is on."
        >
          <IconButton icon="more" className="icon-btn options-more" label="More options" />
          <IconButton
            icon="more"
            className="icon-btn options-more has-active"
            label="More options (one is on)"
          />
        </Specimen>
        <Specimen label="Tool button" use="The toolbar. The active tool is a key held down.">
          <div className="ds-toolbar">
            <IconButton className="tool-btn" icon="move" iconSize={18} label="Move" shortcut="V" />
            <IconButton
              className="tool-btn"
              icon="pencil"
              iconSize={18}
              label="Pencil"
              shortcut="B"
              pressed
            />
            <IconButton className="tool-btn" icon="eraser" iconSize={18} label="Eraser" shortcut="E" />
          </div>
        </Specimen>
      </div>
    </Block>
  );
}

function ColorDemo() {
  const [color, setColor] = useState(pack(102, 196, 255));
  return (
    <div className="ds-color">
      <ColorRow slot="primary" color={color} onChange={setColor} />
    </div>
  );
}

function SegmentedDemo() {
  const [round, setRound] = useState(false);
  return (
    <div className="button-group" role="group" aria-label="Brush tip">
      <IconButton icon="rect" label="Square tip" pressed={!round} onClick={() => setRound(false)} />
      <IconButton icon="ellipse" label="Round tip" pressed={round} onClick={() => setRound(true)} />
    </div>
  );
}

function FieldsBlock() {
  const [n, setN] = useState(64);
  const [opacity, setOpacity] = useState(60);
  const [checked, setChecked] = useState(true);
  const [selectionChecked, setSelectionChecked] = useState(true);
  const [anchor, setAnchor] = useState<Anchor>({ x: 1, y: 1 });
  const [light, setLight] = useState<BoardLight>(DEFAULT_LIGHT);
  return (
    <Block id="fields" title="Fields">
      <div className="ds-grid">
        <Specimen label="Number field" use="Drag its label to scrub the value, or type it.">
          <div className="ds-field">
            <NumberField value={n} min={1} max={512} label="W" ariaLabel="Width" onChange={(v) => setN(v)} />
          </div>
        </Specimen>
        <Specimen
          label="Slider field"
          use="A number with a short range (opacity, brush size): filled up to its value. Drag anywhere on it to change it, click it to type."
        >
          <div className="ds-field">
            <NumberField
              slider
              value={opacity}
              min={0}
              max={100}
              label="◐"
              suffix="%"
              ariaLabel="Opacity"
              scrubHint="Drag to adjust"
              onChange={(v) => setOpacity(v)}
            />
          </div>
        </Specimen>
        <Specimen
          label="Gradient bar"
          use="The Gradient tool's stops: click the bar to add one, drag one to move it, click it for its palette color. Dithered as on the canvas."
        >
          <EditorContext.Provider value={gradientEditor}>
            <GradientEditor />
          </EditorContext.Provider>
        </Specimen>
        <Specimen
          label="Color chips"
          use="The primary and secondary colors, like Photoshop: the front one is what the tools draw with (click it for its picker), a click on the back one brings it to the front, the arrows swap them (X)."
        >
          <EditorContext.Provider value={gradientEditor}>
            <ColorChips />
          </EditorContext.Provider>
        </Specimen>
        <Specimen
          label="Palette color"
          use="A color that must come from the palette (an effect's): the swatch opens the palette's colors."
        >
          <EditorContext.Provider value={gradientEditor}>
            <PaletteColorDemo />
          </EditorContext.Provider>
        </Specimen>
        <Specimen
          label="Color row"
          use="A color: the swatch opens the picker, then its hex code and its opacity (drag ◐ to scrub)."
        >
          <ColorDemo />
        </Specimen>
        <Specimen
          label="Field menu"
          use="A choice among many, in a field (the layer's blend mode): it opens a menu, families apart. Hovering a choice previews it; only a click keeps it."
        >
          <div className="ds-field">
            <button type="button" className="field field-menu">
              <span className="truncate">Multiply</span>
              <Icon name="caret" size={12} />
            </button>
          </div>
        </Specimen>
        <Specimen
          label="Select field"
          use="A choice among a few (a format, a dithering, a direction): SelectField. The one picked shows in a field with a caret, the others in our menu. Never a native select: it looks different in every browser, and like plain text once its border is off."
        >
          <div className="ds-field">
            <SelectDemo />
          </div>
        </Specimen>
        <Specimen
          label="Palette picker"
          use="A plain button in a section header, the current choice and ▾: it opens a menu where each palette shows its colors."
        >
          <button type="button" className="select-plain palette-picker">
            <span className="truncate">Sweetie 16</span>
            <span className="caret">▾</span>
          </button>
        </Specimen>
        <Specimen
          label="Section badge"
          use="A word after a section's title, quiet so it doesn't read as an action: Beta on a feature still being tried out (the Light section)."
        >
          <h2 className="section-title">
            <span className="section-name">Light</span>
            <span className="section-badge">Beta</span>
          </h2>
        </Specimen>
        <Specimen label="Checkbox" use="On/off settings. The native checkbox, in the accent color.">
          <Checkbox checked={checked} onChange={setChecked} label="Pixel grid" />
        </Specimen>
        <Specimen
          label="Selection checkbox"
          use="Selecting files: violet when checked, with a white tick and no visible label."
        >
          <Checkbox
            checked={selectionChecked}
            onChange={setSelectionChecked}
            variant="selection"
            ariaLabel="Select example file"
          />
        </Specimen>
        <Specimen
          label="Segmented icon buttons"
          use="One choice among a few, shown as icons (the brush tip: square or round). The chosen one is held down."
        >
          <SegmentedDemo />
        </Specimen>
        <Specimen label="Chip" use="Quick presets, like canvas sizes.">
          <div className="chips">
            <button type="button" className="chip" aria-pressed="true">
              32 × 32
            </button>
            <button type="button" className="chip">
              64 × 64
            </button>
          </div>
        </Specimen>
        <Specimen
          label="Anchor grid"
          use="Where something is pinned, top left to bottom right (the drawing in the Canvas size dialog). The chosen spot is filled."
        >
          <AnchorGrid value={anchor} onChange={setAnchor} label="Position" />
        </Specimen>
        <Specimen
          label="Light stage"
          use="Where a light comes from (the Light section): drag the lamp around the pixel sphere for the angle, nearer for a higher light. The arrow keys turn and raise it."
        >
          <div className="ds-field">
            <LightStage light={light} onChange={(l) => setLight(l)} />
          </div>
        </Specimen>
      </div>
    </Block>
  );
}

function BoardRowDemo() {
  const [locked, setLocked] = useState(true);
  const [folded, setFolded] = useState(false);
  return (
    <div className="ds-list item-list board-block">
      <div
        className={`item group-item board-item is-open${locked ? ' is-locked' : ''}`}
        onContextMenu={(e) => {
          e.preventDefault();
          openMenu(e.currentTarget, [
            {
              label: locked ? 'Unlock' : 'Lock',
              icon: locked ? 'unlock' : 'lock',
              onSelect: () => setLocked(!locked),
            },
          ]);
        }}
      >
        <IconButton
          icon={folded ? 'chevronRight' : 'caret'}
          className="icon-btn board-toggle"
          label={folded ? 'Expand the board' : 'Fold the board'}
          onClick={() => setFolded(!folded)}
        />
        <span className="group-icon" aria-hidden="true">
          <Icon name="board" size={16} />
        </span>
        <span className="item-name">Finished icons</span>
        <span className="item-actions">
          <IconButton
            icon={locked ? 'lock' : 'unlock'}
            className="icon-btn item-action item-lock"
            label={locked ? 'Unlock' : 'Lock'}
            pressed={locked}
            onClick={() => setLocked(!locked)}
          />
        </span>
      </div>
      {!folded && (
        <div className="board-layers">
          <div className="item">
            <span className="thumb" />
            <span className="item-name">Artwork</span>
          </div>
        </div>
      )}
    </div>
  );
}

function ListsBlock() {
  const row = (name: string, aside: string, state = '') => (
    <div className={`item${state}`}>
      <span className="thumb" />
      <span className="item-name">{name}</span>
      <span className="muted">{aside}</span>
      <span className="item-actions">
        <IconButton icon="unlock" className="icon-btn item-action item-lock" label="Lock" />
        <IconButton icon="eye" className="icon-btn item-action" label="Hide" />
      </span>
    </div>
  );
  return (
    <Block
      id="lists"
      title="Lists"
      intro="File, board and layer rows. The name uses the whole row and is cut with an ellipsis; the icons float over its end on hover. A group has a fold arrow and a folder; what's in it is set in by a step per level (two levels at most)."
    >
      <Specimen
        label="Board row"
        use="Every board has a row, even in a file with only one board. Its lock button shows on hover and stays visible while locked. Locking protects the board and its contents without changing individual layer locks. The row menu also offers Lock / Unlock; the fold arrow still works while locked."
      >
        <BoardRowDemo />
      </Specimen>
      <div className="ds-list item-list">
        <div className="item group-item" style={{ '--depth': 0 } as React.CSSProperties}>
          <span className="icon-btn group-toggle">
            <Icon name="caret" size={16} />
          </span>
          <span className="group-icon">
            <Icon name="folder" size={16} />
          </span>
          <span className="item-name">Group</span>
        </div>
        <div className="item" style={{ '--depth': 1 } as React.CSSProperties}>
          <span className="thumb" />
          <span className="item-name">Layer in the group</span>
        </div>
        {row('Background', '')}
        {row('Character, with a name long enough to be cut', '50 %', ' is-active')}
        {row('Hidden layer', '', ' is-hidden')}
      </div>
    </Block>
  );
}

function TabsDemo() {
  const [tab, setTab] = useState('colors');
  return (
    <div className="panel-tabs ds-tabs" role="tablist" aria-label="Adjustments">
      {[
        ['colors', 'Colors'],
        ['remap', 'Remap'],
      ].map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          className="panel-tab"
          onClick={() => setTab(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function PillTabsDemo() {
  const [tab, setTab] = useState('react');
  return (
    <div className="code-tabs" role="tablist" aria-label="Language">
      {[
        ['react', 'React'],
        ['svg', 'SVG'],
        ['css', 'CSS'],
      ].map(([id, label]) => (
        <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function SurfacesBlock() {
  const grass = STAMP_COLLECTIONS[0].categories[0];
  const [paletteColors, setPaletteColors] = useState(true);

  return (
    <Block id="surfaces" title="Surfaces">
      <div className="ds-grid">
        <Specimen
          wide
          label="Menu bar"
          use="Across the top: the menus, the file name in the middle, the zoom on the right. Hovering a title opens it once a menu is open; ←/→ move along. Folds into ☰ under 1000px."
        >
          <header className="menubar ds-static">
            <div className="menubar-start">
              <span className="menubar-logo">
                <Icon name="logo" size={16} />
              </span>
              <nav className="menubar-menus">
                <button type="button" className="menubar-title" aria-expanded="true">
                  File
                </button>
                <button type="button" className="menubar-title">
                  Edit
                </button>
                <button type="button" className="menubar-title">
                  View
                </button>
              </nav>
            </div>
            <div className="menubar-file">
              <input defaultValue="Knight" size={6} aria-label="File name" />
              <span className="muted">16 × 16 px</span>
            </div>
            <div className="menubar-end">
              <button type="button" className="zoom-button">
                800 %<span className="caret">▾</span>
              </button>
            </div>
          </header>
        </Specimen>
        <Specimen
          wide
          label="Command palette"
          use="Ctrl+K or the magnifier: type to find a command of the menus or a tool. ↑/↓ and Enter, or a click; the menu it comes from on the left, its shortcut on the right."
        >
          <div className="command-palette ds-static">
            <label className="command-search">
              <Icon name="search" size={16} />
              <input defaultValue="calque" aria-label="Search" />
            </label>
            <ul className="command-list" role="listbox">
              <li role="option" aria-selected="true" className="command-item">
                <span className="command-category">Layer</span>
                <span className="command-label">New layer</span>
                <span className="command-shortcut">⇧N</span>
              </li>
              <li role="option" aria-selected="false" className="command-item">
                <span className="command-category">Layer</span>
                <span className="command-label">Duplicate layer</span>
                <span className="command-shortcut">⇧D</span>
              </li>
            </ul>
          </div>
        </Specimen>
        <Specimen
          label="Menu"
          use="Menu bar, right-click and … menus. Blue on hover; › opens a submenu. An item can show palette swatches, or a small picture before its name (a dithering pattern in the current colors)."
        >
          <div className="menu ds-static" role="menu">
            <button type="button" className="menu-item" role="menuitem">
              <Thumbnail
                pixels={() => menuDemoPixels}
                width={menuDemoWidth}
                height={menuDemoHeight}
                version={1}
                size={28}
              />
              <span>Pixel Artwork</span>
              <span className="menu-updated-at">2 h</span>
            </button>
            <div className="menu-separator" />
            <button type="button" className="menu-item is-checked has-swatches" role="menuitem">
              <span>SLSO8</span>
              <span className="menu-shortcut">8</span>
              <span className="menu-swatches">
                {['#0d2b45', '#203c56', '#544e68', '#8d697a', '#d08159', '#ffaa5e', '#ffd4a3', '#ffecd6'].map(
                  (c) => (
                    <i key={c} style={{ background: c }} />
                  ),
                )}
              </span>
            </button>
            <div className="menu-separator" />
            <button type="button" className="menu-item has-submenu" role="menuitem">
              <span>Recent</span>
              <span className="menu-chevron" />
            </button>
            <button type="button" className="menu-item is-checked" role="menuitem">
              <DitherSample pattern="bricks" first={pack(138, 95, 58)} second={pack(232, 216, 176)} />
              <span>Bricks</span>
            </button>
            <button type="button" className="menu-item" role="menuitem">
              Duplicate
            </button>
            <button type="button" className="menu-item" role="menuitem">
              Download as .baipix
            </button>
            <div className="menu-separator" />
            <button type="button" className="menu-item" role="menuitem" disabled>
              Delete
            </button>
          </div>
        </Specimen>
        <Specimen
          label="Stamp picker"
          use="The Stamp tool's choice: a button with the current stamp, which opens a grid by collection and category. The thumbnails show the colors from the four-color Game Boy palette when Palette colors is on, or the original colors when off. Collections from the library will join Nature here."
        >
          <div className="popover stamp-picker ds-static" style={{ position: 'static' }}>
            <div className="popover-header">Nature</div>
            <div className="stamp-picker-body">
              <div className="stamp-picker-category">
                <div className="stamp-picker-label">Grass</div>
                <div className="stamp-picker-grid">
                  {grass.presets.slice(0, 6).map((p, k) => (
                    <button
                      key={p.id}
                      type="button"
                      className="stamp-tile"
                      aria-label={p.id}
                      aria-pressed={k === 0}
                    >
                      <StampThumb preset={p} palette={stampDemoPalette} paletteColors={paletteColors} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <button type="button" className="stamp-picker-button" aria-expanded="true">
            <StampThumb
              preset={grass.presets[0]}
              size={20}
              palette={stampDemoPalette}
              paletteColors={paletteColors}
            />
            <span>Grass tufts</span>
            <Icon name="caret" size={12} />
          </button>
          <Checkbox checked={paletteColors} onChange={setPaletteColors} label="Palette colors" />
        </Specimen>
        <Specimen
          label="Size list"
          use="Starting points for a new file (the new file dialog, the first launch): plain rows: the name, the size and what it sets up. A click picks one, a double-click or Enter starts with it."
        >
          <div style={{ width: 288 }}>
            <SizeList
              recent={[{ width: 48, height: 48 }]}
              selected="sprite"
              onPick={() => {}}
              onCreate={() => {}}
            />
          </div>
        </Specimen>
        <Specimen
          label="Tour bubble"
          use="The first-launch tips: one at a time, pointing at what it's about (a violet ring around it), with the step, Skip and Next. Nothing is blocked meanwhile."
        >
          <div className="tour-bubble popover ds-static" style={{ width: 260 }}>
            <strong>Pixel gap</strong>
            <p>Space the pixels apart for an LED look, on the canvas and in exports.</p>
            <div className="tour-footer">
              <span className="muted">6 / 7</span>
              <button type="button" className="tour-skip">
                Skip the tour
              </button>
              <button type="button" className="btn btn-primary">
                Next
              </button>
            </div>
          </div>
        </Specimen>
        <Specimen
          label="Popover"
          use="Options under the button that opens them, like the top bar's Display: a title, then the options. A click elsewhere or Escape closes it."
        >
          <div className="popover display-popover ds-static" style={{ width: 220 }}>
            <div className="popover-header">Display</div>
            <div className="popover-body">
              <Checkbox checked onChange={() => {}} label="Pixel grid" />
              <Checkbox checked={false} onChange={() => {}} label="Tile preview" />
            </div>
          </div>
        </Specimen>
        <Specimen label="Toast" use="Short feedback at the bottom, inverted, with at most one action (Undo).">
          <div className="toast is-visible ds-static">
            Layer deleted.
            <button type="button" className="toast-action">
              Undo
            </button>
          </div>
        </Specimen>
        <Specimen
          label="Toast with details"
          use="When there is more to say, like what an Aseprite file lost on the way: a Details line opens the list, and the toast stays while it's open."
        >
          <div className="toast is-visible ds-static">
            Slime.aseprite opened with some import adjustments.
            <details className="toast-details" open>
              <summary>Details (2)</summary>
              <ul className="toast-details-list">
                <li>Animation tags were not preserved.</li>
                <li>Aseprite slices were not preserved.</li>
              </ul>
            </details>
          </div>
        </Specimen>
        <Specimen
          label="Floating window"
          use="A small tool window over the canvas (the preview): drag it by its title, fold or close it, resize it by its corner. Zoomed in on the canvas, a blue frame shows the part in view (a minimap)."
        >
          <div className="floating-preview ds-static ds-window" role="dialog" aria-label="Preview">
            <div className="floating-preview-header">
              <span className="floating-preview-title">Preview</span>
              <button type="button" className="select-plain floating-preview-zoom">
                Fit ▾
              </button>
              <IconButton icon="up" label="Fold" />
              <IconButton icon="close" label="Close" />
            </div>
            <div className="preview floating-preview-body" />
          </div>
        </Specimen>
        <Specimen
          label="Timeline"
          wide
          use="The active board's frames under the canvas, the whole width: a row per layer, a column per frame, a dot where the layer is drawn, a ring where it's empty. The frame shown is violet, the cell being drawn on filled; frames picked with Shift or Cmd/Ctrl-click get a light violet. The ghost turns the onion skin on, and the arrows next to its fields make it loop around the ends; after the loop, Active layer only ghosts just the layers being drawn, and Tint turns the red-before, blue-after coloring off so the ghosts keep their own colors. The Animate button beside Export opens it."
        >
          <div className="timeline ds-static ds-timeline">
            <div className="timeline-bar">
              <span className="timeline-title">Timeline</span>
              <IconButton icon="first" label="First frame" />
              <IconButton icon="play" label="Play" />
              <span className="timeline-count">2 / 4</span>
              <IconButton icon="onion" label="Onion skin" />
              <span className="timeline-spacer" />
              <IconButton icon="plus" label="New frame" />
              <IconButton icon="trash" label="Delete frame" />
              <IconButton icon="close" label="Hide the timeline" />
            </div>
            <div
              className="timeline-grid"
              style={{ gridTemplateColumns: 'var(--timeline-names) repeat(4, 24px)' }}
            >
              <span className="timeline-corner" />
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`timeline-frame${n === 2 ? ' is-active is-picked' : ''}${n === 3 ? ' is-picked' : ''}`}
                >
                  {n}
                </button>
              ))}
              {['Face', 'Body'].map((name, row) => (
                <div key={name} className="timeline-row" role="row">
                  <span className={`timeline-name${row === 1 ? ' is-active' : ''}`}>{name}</span>
                  {[0, 1, 2, 3].map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-label={`${name}, frame ${f + 1}`}
                      className={`timeline-cel${f === 1 || f === 2 ? ' in-frame' : ''}${f === 1 && row === 1 ? ' is-active' : ''}`}
                    >
                      <span className={row === 0 && f === 3 ? 'timeline-dot is-empty' : 'timeline-dot'} />
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </Specimen>
        <Specimen
          label="Timeline on touch"
          wide
          use="On a touch screen or a phone, the timeline is one strip: play, the frames as thumbnails that scroll under the finger (the shown one ringed in violet, its number on violet), a new frame and the onion skin; on a tablet the duration too. A long press on a frame opens its menu, its duration first. The film button in the phone's top bar opens and closes it."
        >
          <div className="timeline is-touch ds-static ds-timeline-touch">
            <IconButton icon="play" label="Play" />
            <span className="timeline-divider" />
            <div className="timeline-thumbs">
              {[1, 2, 3, 4].map((n) => (
                <button key={n} type="button" className={`timeline-thumb${n === 2 ? ' is-active' : ''}`}>
                  <span className="thumb" style={{ display: 'block', width: 36, height: 36 }} />
                  <span className="timeline-thumb-number">{n}</span>
                </button>
              ))}
            </div>
            <IconButton icon="plus" label="New frame" />
            <IconButton icon="onion" label="Onion skin" />
          </div>
        </Specimen>
        <Specimen
          label="Tabs"
          use="Kinds of content in one panel (Design / Export, the Adjustments). The current one is underlined."
        >
          <TabsDemo />
        </Specimen>
        <Specimen
          label="Sidebar item"
          use="The sections of the files screen, its sidebar: the current one filled, a count at the right. A drawing's card held over Trash outlines it, like a group taking a layer."
        >
          <div style={{ width: 200 }}>
            <button type="button" className="home-nav-item is-active">
              <Icon name="image" size={16} />
              Drawings
            </button>
            <button type="button" className="home-nav-item drop-into">
              <Icon name="trash" size={16} />
              Trash
              <span className="home-nav-count">2</span>
            </button>
          </div>
        </Specimen>
        <Specimen
          wide
          label="Preset card"
          use="A preset on the first files screen: a small picture in the interface's grey, in the preset's palette on hover, bigger as the board is."
        >
          <div className="home-templates-grid" style={{ maxWidth: 640 }}>
            {['sprite', 'emote', 'gameboy'].map((id) => {
              const preset = TEMPLATES.find((p) => p.id === id);
              return preset && <PresetCard key={id} template={preset} />;
            })}
          </div>
        </Specimen>
        <Specimen
          label="Pill tabs"
          use="A choice of what to show in a dialog (the Code dialog's languages). The current one is filled in violet."
        >
          <PillTabsDemo />
        </Specimen>
        <Specimen
          wide
          label="Code well"
          use="Code to read and copy (the Code dialog): monospace, scrolls both ways, focusable for the keyboard."
        >
          <pre className="code-preview" tabIndex={0} aria-label="Code">
            <code>
              {
                'import type { SVGProps } from \'react\';\n\nexport function Knight(props: SVGProps<SVGSVGElement>) {\n  return <svg viewBox="0 0 16 16" {...props} />;\n}'
              }
            </code>
          </pre>
        </Specimen>
        <Specimen label="Tooltip" use="On hover of any element with data-tip. Dark in both themes.">
          <button type="button" className="btn" data-tip="A tooltip" data-kbd="⌘K">
            Hover me
          </button>
        </Specimen>
      </div>
    </Block>
  );
}

/* ------------------------------------------------------------------ accessibility */

const PAIRS: [string, string, string, number][] = [
  ['Text on panels', '--text', '--panel', 4.5],
  ['Muted text on panels', '--muted', '--panel', 4.5],
  ['Text on the canvas', '--text', '--canvas', 4.5],
  ['Muted text on the canvas', '--muted', '--canvas', 4.5],
  ['Muted text on blue (hover)', '--glow-muted', '--glow', 4.5],
  ['Menu text', '--menu-text', '--menu-bg', 4.5],
  ['Menu shortcuts', '--menu-shortcut', '--menu-bg', 4.5],
  ['Ink on blue', '--glow-ink', '--glow', 4.5],
  ['Accent ink on accent', '--accent-ink', '--accent', 4.5],
  ['Toast text', '--toast-text', '--toast-bg', 4.5],
  ['Tooltip text', '--tooltip-text', '--tooltip-bg', 4.5],
  ['Blue lines on panels', '--glow-line', '--panel', 3],
];

function ContrastTable() {
  const [rows, setRows] = useState<{ label: string; light: number; dark: number; min: number }[]>([]);
  useEffect(() => {
    // Let the browser resolve light-dark() under each color scheme, then measure.
    const measure = (scheme: 'light' | 'dark', fg: string, bg: string) => {
      const el = document.createElement('span');
      el.style.colorScheme = scheme;
      el.style.color = `var(${fg})`;
      el.style.backgroundColor = `var(${bg})`;
      document.body.appendChild(el);
      const cs = getComputedStyle(el);
      const ratio = contrast(cs.color, cs.backgroundColor);
      el.remove();
      return ratio;
    };
    setRows(
      PAIRS.map(([label, fg, bg, min]) => ({
        label,
        light: measure('light', fg, bg),
        dark: measure('dark', fg, bg),
        min,
      })),
    );
  }, []);
  const cell = (v: number, min: number) => (
    <td className={v >= min ? 'is-pass' : 'is-fail'}>
      {v.toFixed(1)} {v >= min ? '✓' : '✗'}
    </td>
  );
  return (
    <table className="ds-table">
      <thead>
        <tr>
          <th>Pair</th>
          <th>Needs</th>
          <th>Light</th>
          <th>Dark</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label}>
            <td>{r.label}</td>
            <td className="muted">{r.min}:1</td>
            {cell(r.light, r.min)}
            {cell(r.dark, r.min)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function AccessibilityBlock() {
  return (
    <Block
      id="accessibility"
      title="Accessibility"
      intro="Contrast is measured live from the tokens (WCAG AA: 4.5:1 for text, 3:1 for lines and controls)."
    >
      <ContrastTable />
      <ul className="ds-rules">
        <li>Every icon button has a label (aria-label and tooltip).</li>
        <li>Focus is always visible: a 2px blue outline (--glow-line).</li>
        <li>Animations are turned off with “reduce motion”.</li>
        <li>
          On a touch screen, tools, icon buttons, list rows and menu rows are 44 px (--touch); fields, text
          buttons and selects are 36 px, checkboxes 18 px, and icons 20 px.
        </li>
        <li>Everything in the panels can be reached with the keyboard (to do, #33).</li>
      </ul>
    </Block>
  );
}

export function DesignSystem() {
  return (
    <div className="ds">
      <header className="ds-header">
        <a href="#top" className="ds-brand">
          <Icon name="logo" size={24} />
          <span>Baipix design system</span>
        </a>
        <ThemeSwitch />
      </header>
      <div className="ds-body">
        <nav className="ds-nav" aria-label="Sections">
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`}>
              {label}
            </a>
          ))}
          <a href="./" className="muted">
            Open the editor →
          </a>
        </nav>
        <main className="ds-main" id="top">
          <LogoBlock />
          <ColorsBlock />
          <TypeBlock />
          <ShapesBlock />
          <IconsBlock />
          <ButtonsBlock />
          <FieldsBlock />
          <ListsBlock />
          <SurfacesBlock />
          <AccessibilityBlock />
        </main>
      </div>
      <Tooltips />
      {/* For the specimens that open a menu. */}
      <MenuHost />
    </div>
  );
}
