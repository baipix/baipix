---
layout: ../../../layouts/DocsLayout.astro
title: Export
description: 'Export pixel art from Baipix: PNG at 1× to 32×, animated GIF/SVG and Lottie, PNG sequences, clean SVG with one path per color, Aseprite files, sprite sheets of the frames or the layers, tilesets for Godot and Tiled, every board at once, and copy as SVG or PNG.'
---

<figure class="shot">
  <img class="for-light" src="../../shots/export-light.webp" width="380" height="475" alt="The Export dialog: a preview of the sunset, its size, the pixel size from 1× to 32×, the name, the format, and Export, Copy as SVG and Copy as PNG." loading="lazy" />
  <img class="for-dark" src="../../shots/export-dark.webp" width="380" height="475" alt="The Export dialog: a preview of the sunset, its size, the pixel size from 1× to 32×, the name, the format, and Export, Copy as SVG and Copy as PNG." loading="lazy" />
</figure>

**Export** at the top right, File › Export, <kbd>Ctrl</kbd>+<kbd>E</kbd> or <kbd>Ctrl</kbd>+<kbd>S</kbd> opens the dialog: a preview of what you'll get, its size in pixels, and its options.

## Size and background

- **Pixel size**, 1× to 32×: how many screen pixels each drawing pixel becomes. A 32 × 32 sprite at 8× is a 256 × 256 image.
- The **gap** set in the Board section spaces the pixels apart, for an LED look, in PNG, GIF, Animated SVG, Lottie, SVG and sprite sheet exports.
- **Include the background**: the board's background color, or a transparent image.
- **Active layer only**: just the layer you're on. Not for Aseprite or Layers + sprite sheet, which keep every layer.

## Formats

- **PNG**: an image, sharp at the pixel size you picked. With **Several sizes**, export square PNGs at 16, 32, 180 or 512 px, one for each selected size, in a single ZIP.
- **GIF**: an animated image that loops forever. Each frame keeps its duration from the timeline, rounded to 10 ms, and the drawing keeps its exact colors up to 255 of them. Fully transparent pixels stay transparent; semi-transparent pixels become opaque. See [Animation](../../animation/animation/).
- **Animated SVG**: one self-contained `.svg` file holding every frame (one path per color, as in SVG export) and CSS keyframes that loop through them using each frame's duration. It stays sharp at any size, can be embedded through `<img>` on websites, although animation support depends on the host platform. GitHub displays SVGs as static images, and supports a transparent or board background. The exported SVG includes a `prefers-reduced-motion` rule that keeps the first frame visible when opened as a standalone document. However, browsers may not apply the embedding page's reduced-motion preference to SVGs loaded through `<img>`. In Chromium, the animation continues in this embedding mode even when reduced motion is enabled. Design tools like Figma show the first frame only.
- **Lottie**: a standard vector animation in a `.json` file. It uses 100 FPS, so every frame duration is rounded to the nearest 10 ms. Each frame becomes one shape layer, with shapes grouped by color. The board uses the selected **Pixel size** and **Gap**, and can stay transparent or include the background. A single-frame board exports as a one-frame animation too.
- **PNG sequence**: one PNG per frame, named in order (`frog-01.png`, `frog-02.png`…), in a .zip, for tools and pipelines that want the frames apart.
- **SVG**: vector, light and sharp at any size. Each color is one path, neighboring pixels of the same color merged, so there are no thin lines between them. Layers and groups come out as named groups, with their opacity and blend modes. See [Pixel art to SVG](../../../pixel-art-to-svg/).
- **Aseprite**: an .aseprite file to keep working there, with the layers, groups, blend modes, the palette, and every frame with its duration.
- **Frames + sprite sheet**: a .zip with the animation's frames on one sheet, and its JSON in the TexturePacker format, each frame's duration included, for a game engine to play it. **Columns** sets how many frames go on a row.
- **Layers + sprite sheet**: a .zip with one PNG per visible layer, named after it, and a sheet with the layers side by side, left to right from the bottom layer. **Columns** sets how many go on a row: fewer make a grid, read left to right then top to bottom. A JSON file comes with the sheet, giving each layer's place on it in the TexturePacker format, so Phaser, Unity or a Godot importer cut the frames without setup. Each PNG has the layer's own pixels, at full opacity, for game engines that put sprites together or swap them.
- **Tileset**: the drawing cut into tiles of W × H pixels, for a game engine. A .zip with the tiles on one PNG sheet, a Tiled tileset and a Tiled map that draws the drawing again; Godot takes the PNG as it is. **Leave out empty and repeated tiles** keeps the sheet small.

For either sprite sheet format, **Cell spacing** and **Outer padding** add transparent margins in drawing pixels, scaled with the export pixel size and gap. **Power-of-two size** pads the final PNG dimensions with transparency without rescaling the sprites. The JSON coordinates and live preview reflect these settings.

## Every board at once

In a file of several boards, **All boards** exports each one, named after it, in a .zip, in every format but Tileset and Layers + sprite sheet. For GIF, each board's animation is a GIF of its own. For Animated SVG, each board gets its own `.svg`. For Lottie, each board gets its own `.json`. For a PNG sequence, each board's frames go in a folder of their own. For Frames + sprite sheet, each board gets its sheet and its JSON.

## Copy instead of saving

- **Copy as SVG** (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>): paste the drawing straight into Figma or Illustrator, as shapes you can edit. See [Pixel art for Figma](../../../pixel-art-for-figma/).
- **Copy as PNG**: for apps that only take images.

A plain <kbd>Ctrl</kbd>+<kbd>C</kbd> on a selection or on layers works too: Figma pastes shapes, Slack, Notion and other apps get the picture, and Baipix gets the pixels back as they were.

## Save the file itself

Export makes images. To keep the drawing with its layers and boards, use **File › Download as .baipix**: see [Files and saving](../../getting-started/files-and-saving/).
