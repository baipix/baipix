---
layout: ../../../layouts/DocsLayout.astro
title: The interface
description: 'A tour of the Baipix editor: the menu bar, the Layers panel, the toolbar and its options, the right panel, and the floating preview.'
---

Baipix is laid out like a design tool. The canvas fills the window, and everything else floats around it.

<figure class="shot">
  <img class="for-light" src="../../shots/interface-light.webp" width="1440" height="900" alt="The Baipix editor with a pixel art sunset, its parts numbered from 1 to 6." loading="lazy" />
  <img class="for-dark" src="../../shots/interface-dark.webp" width="1440" height="900" alt="The Baipix editor with a pixel art sunset, its parts numbered from 1 to 6." loading="lazy" />
  <figcaption>1 The menus · 2 The Layers panel · 3 The toolbar · 4 The tool’s options · 5 The right panel · 6 The preview</figcaption>
</figure>

## The menu bar

Across the top, from left to right:

- **The menus**: File, Edit, Image, Layer, Select, View and Help. Every command is in one of them, with its shortcut.
- **The file's name**, in the middle, and the board's size. Click the name to rename the file, or the arrow next to it to switch to a recent file.
- **The display options** (the grid button): the pixel grid, the tile preview and rulers. Symmetry is in the tool options bar and the View menu.
- **View › Grayscale** (<kbd>Shift</kbd>+<kbd>B</kbd>) shows the drawing and the preview in shades of gray, to check the values: whether the subject stands out from the background, whether two colors are too close in brightness. The pixels don't change.
- **The zoom**. Click it for the zoom levels, or double-click it to fit the drawing to the window.
- **The command palette** (the magnifier, or <kbd>Ctrl</kbd>+<kbd>K</kbd>): type a few letters to find any command.
- **The code button** (`</>`): the drawing as a React component, SVG, CSS, JSON or ASCII.
- **Animate** (the film button): the timeline, to animate the board frame by frame. See [Animation](../../animation/animation/).
- **Export**: PNG, animated GIF, a PNG sequence, SVG, Aseprite, a sprite sheet or a tileset.

On a Mac, <kbd>Ctrl</kbd> is <kbd>Cmd</kbd> everywhere in Baipix.

## The Layers panel

<figure class="shot">
  <img class="for-light" src="../../shots/layers-light.webp" width="256" height="285" alt="The Layers panel: the file’s name, the Layers header with its buttons, and five layers, Middle clouds selected." loading="lazy" />
  <img class="for-dark" src="../../shots/layers-dark.webp" width="256" height="285" alt="The Layers panel: the file’s name, the Layers header with its buttons, and five layers, Middle clouds selected." loading="lazy" />
</figure>

On the left. It lists the drawing's layers, top first, with their groups. Above them come the file's components, if it has any. In a file of several boards, each board has its own row, the active one open.

- Click a layer to work on it. Shift-click or Ctrl-click to select several.
- Drag a layer to reorder it, or onto a group to put it inside.
- The buttons next to Layers add a reference image, turn the selection into a component, or add a layer.
- Right-click a layer for everything else: duplicate, merge, group, lock, rename.

The button at the top right of the panel folds it into a small pill (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>\\</kbd>), to give the canvas the whole window.

## The toolbar and its options

<figure class="shot">
  <img class="for-light" src="../../shots/toolbar-light.webp" width="720" height="116" alt="The Pencil’s options above the toolbar: size, square or round tip, stabilizer, pixel perfect." loading="lazy" />
  <img class="for-dark" src="../../shots/toolbar-dark.webp" width="720" height="116" alt="The Pencil’s options above the toolbar: size, square or round tip, stabilizer, pixel perfect." loading="lazy" />
</figure>

At the bottom. Tools of the same family share a button, and the button shows the last one you used: the small arrow next to it opens the others. Each tool also has a single key, listed in [Keyboard shortcuts](../../reference/shortcuts/).

Just above the toolbar, the **options bar** shows the current tool's settings: the pencil's size, pixel perfect and stabilizer, the gradient's shape and dithering, a shape's outline or fill, and so on. The <span>…</span> button holds the less common ones.

Undo and redo are at the right end of the toolbar.

## The right panel

<figure class="shot">
  <img class="for-light" src="../../shots/right-panel-light.webp" width="264" height="522" alt="The right panel: Board, Light, Colors, Layer and Effects." loading="lazy" />
  <img class="for-dark" src="../../shots/right-panel-dark.webp" width="264" height="522" alt="The right panel: Board, Light, Colors, Layer and Effects." loading="lazy" />
</figure>

What's selected, in five sections:

- **Board**: the width and height, the gap between pixels, the isometric grid, and the background color. Its picker has an eyedropper: click the canvas to take the background's color from the drawing.
- **Light**: where the light comes from, a guide to shade by. See [Shade and lighten](../../colors/shade-and-lighten/#the-light).
- **Colors**: the two colors you draw with, as overlapping chips, and the file's palette. Click the front chip to change it, the one behind to bring it to the front, or press <kbd>X</kbd> to swap them.
- **Layer**: the active layer's name, visibility, blend mode and opacity.
- **Effects**: an outline, a shadow or a glow on the layer.

## The canvas

- **Pan** with the Hand tool (<kbd>H</kbd>), or hold <kbd>Space</kbd> and drag with any tool.
- **Zoom** with a pinch on a trackpad, the mouse wheel, or <kbd>Ctrl</kbd> with either, toward the pointer.
- On a trackpad, **two fingers pan** in any direction.
- On a phone or tablet, pinch with two fingers to zoom and pan. A **long press** picks the color under your finger, a **two-finger tap** undoes and a **three-finger tap** redoes.
- In the top right corner: the drawing's size, its number of layers and colors, and the pointer's coordinates.
- In the bottom right corner: the version, which opens what's new.

A dialog (export, new file, code…) closes with its ×, <kbd>Esc</kbd>, or a click outside it.

## The preview

<figure class="shot">
  <img class="for-light" src="../../shots/preview-light.webp" width="234" height="200" alt="The floating preview, showing the whole sunset at 2×." loading="lazy" />
  <img class="for-dark" src="../../shots/preview-dark.webp" width="234" height="200" alt="The floating preview, showing the whole sunset at 2×." loading="lazy" />
</figure>

A small floating window with the whole drawing at a fixed size, so you see it as it will be while you work up close. When the canvas shows only part of the drawing, a frame marks where you are: drag it to move around. Drag the window by its title, resize it by its corner, or fold it.

## The files screen

<figure class="shot">
  <img class="for-light" src="../../shots/files-light.webp" width="1440" height="900" alt="The files screen: a sidebar with Drawings and Trash, the drawings as cards, a sort menu, grid and list views, and Import and Create at the top right." loading="lazy" />
  <img class="for-dark" src="../../shots/files-dark.webp" width="1440" height="900" alt="The files screen: a sidebar with Drawings and Trash, the drawings as cards, a sort menu, grid and list views, and Import and Create at the top right." loading="lazy" />
</figure>

Baipix opens on your drawings, laid out like a files app: a sidebar with Drawings and the Trash, and at its bottom the docs, a bug or idea form, and what's new; Import and Create at the top right; a menu to sort the drawings (alphabetically or by last change, oldest or newest first) and a grid or a list view. The first time, before any drawing, the same screen welcomes you with the presets as cards: one click, and the canvas is ready, its palette and views set. Come back to it with File › Recent › All files. See [Create and open files](../create-and-open/).

## On a phone

On a phone, or in a narrow window, the interface folds up around the drawing:

- **The toolbar** at the bottom holds the two colors, the pencil, the eraser, the paint bucket and the selection, then the last other tool you took, and **…** for all the tools, by what they're for and with their names.
- **The two colors** open the palette: tap a color to draw with it, press longer to make it the color behind. **Edit color…** opens the picker.
- **Undo** and **Redo** float just above, with the tool's options.
- At the top, **☰** is the menu bar, the file's name switches files, and the two buttons next to Export open the layers and the properties from the bottom. A tap on the drawing closes them.

## On a tablet

On a tablet, the tools stand in a rail down the left edge, under your thumb, with **Undo** and **Redo** at its foot, and the tool's options sit at the bottom. A family of tools (the selections, the shapes, the fills) opens from the small arrow in its button's corner. The Move tool's buttons, **Duplicate**, the flips and the turns, have their names under them.

Held upright, the drawing gets the whole width: the panels are closed, and the two buttons before the film one in the top bar open the layers and the properties over the drawing. A tap beside closes them. The palette stays at hand in a strip along the bottom: tap a color to draw with it, press longer to make it the color behind, and tap the two colors at its start for the picker. A palette longer than the strip scrolls sideways. Turned sideways, both panels stay open, as on a computer.
