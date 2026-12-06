---
layout: ../../../layouts/DocsLayout.astro
title: Move, resize and rotate
description: 'Move, resize and rotate layers in Baipix with handles like a design tool, nudge them with the arrow keys, flip them, turn them by 90°, skew them in whole pixels, and align them.'
---

## The Move tool

With the Move tool (<kbd>V</kbd>), the layer you'll move is framed, with handles around its pixels.

<figure class="shot">
  <img class="for-light" src="../../shots/move-handles-light.webp" width="832" height="514" alt="A selection with the Move tool: a dashed frame with handles on its corners and sides, and its size under it, 49 × 37." loading="lazy" />
  <img class="for-dark" src="../../shots/move-handles-dark.webp" width="832" height="514" alt="A selection with the Move tool: a dashed frame with handles on its corners and sides, and its size under it, 49 × 37." loading="lazy" />
</figure>

- **Click a pixel** to grab its layer, and drag. Hold <kbd>Ctrl</kbd> to move the active layer wherever you click.
- **Arrow keys** nudge it by 1 pixel, with <kbd>Shift</kbd> by 8.
- **Duplicate**, in the tool's options, copies the selection onto a new layer just above, in the same place, or the layer itself when nothing is selected. Drag, flip or turn the copy: a face copied and flipped for the other side of a head, without a keyboard.
- **Click an empty spot**, or press <kbd>Escape</kbd>, to let go of the frame.
- A layer dragged out of every board stays there, beside them: see [Boards](../../boards/boards/).

## Resize and rotate

- Drag a **corner** or a **side** of the frame to resize, with sharp pixels. <kbd>Shift</kbd> keeps the proportions, <kbd>Alt</kbd> resizes from the center.
- Just outside a corner, the cursor turns: drag to **rotate**.
- Several selected layers resize and turn together, as one.

## Skew

Skewing slants what's selected, or the layer, in whole pixels, with no blur: a flat front becomes a side face at 2:1, the everyday move of isometric pixel art.

- Hold <kbd>Cmd</kbd>/<kbd>Ctrl</kbd> and drag a **side** of the frame: the right or left side slides the columns up or down, the top or bottom one the rows sideways, and the side across stays. Add <kbd>Shift</kbd> to snap to the clean slopes, 2:1, 1:1 and 1:2.
- **Skew** in the Move tool's options has the common slants in one click (up or down at 2:1 or 1:1, leaning right or left at 1:2), and **Slant with the sides of the frame**, to drag a side without the key, on a tablet for instance.
- Several selected layers slant together, as one. It's one step to undo.

## Flip, turn, align

In the Image menu, for the selection or the layer, and as buttons in the Move tool's options:

- **Flip horizontally** (<kbd>Shift</kbd>+<kbd>H</kbd>) and **vertically** (<kbd>Shift</kbd>+<kbd>V</kbd>).
- **Rotate 90°** clockwise (<kbd>Shift</kbd>+<kbd>R</kbd>) or counterclockwise (<kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>).
- **Align** what's drawn to the board: left, center, right, top, middle or bottom (<kbd>Alt</kbd>+<kbd>A</kbd>, <kbd>H</kbd>, <kbd>D</kbd>, <kbd>W</kbd>, <kbd>V</kbd>, <kbd>S</kbd>).
