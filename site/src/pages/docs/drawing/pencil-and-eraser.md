---
layout: ../../../layouts/DocsLayout.astro
title: Pencil and eraser
description: 'The Baipix pencil for pixel art: size, square or round tip, pixel perfect lines, the stabilizer, straight lines with Shift, dithering patterns and brushes made from a selection.'
---

The pencil (<kbd>B</kbd>) and the eraser (<kbd>E</kbd>) share their size, tip and stabilizer: what you set for one is set for the other.

<figure class="shot">
  <img class="for-light" src="../../shots/pencil-more-light.webp" width="1060" height="315" alt="The Pencil’s options bar, its … menu open on brushes, Nature stamps, Dithering with a sample of each pattern, lasso fill and blend." loading="lazy" />
  <img class="for-dark" src="../../shots/pencil-more-dark.webp" width="1060" height="315" alt="The Pencil’s options bar, its … menu open on brushes, Nature stamps, Dithering with a sample of each pattern, lasso fill and blend." loading="lazy" />
</figure>

## The basics

- **Left click** draws with the front color, **right click** with the one behind it.
- **Size**: from 1 pixel up, or press <kbd>1</kbd> to <kbd>9</kbd>. The brush outline under the pointer shows what you'll paint.
- **Tip**: square or round. From 3 pixels, a round tip paints a round shape.
- Hold <kbd>Alt</kbd> to pick a color under the pointer, then let go to keep drawing.

## Stylus pressure

After a pressure-capable pen reports changing pressure:

- **Stylus pressure** appears in the options for Pencil, Eraser, Shade, Lighten and Blur. It is off by default: turn it on to vary the brush size from 1 pixel up to the selected size. The same setting is shared by these tools.
- **Pressure response** adjusts how quickly the size grows; 50% is linear. Pens that report only the browser's default pressure keep the selected size.
- For pressure to affect brush size, choose a size greater than 1 pixel.
- With **Mix** on, the pencil keeps its size too, and the pressure sets how much it mixes.
- With **Dithering** on, the pencil keeps its size and the pressure sets how much of the pattern it lays, like shading with a pencil on paper: a light touch puts down 1 pixel in 4, in an even grid, and pressing harder fills it in, up to solid. Only the main color is laid, the pixels in between stay as they are, and going over again only adds.

## Mix

**Mix**, in the pencil's options, paints like watercolor that stays in your palette. Each pass mixes the color into the pixels under the brush, by the **Strength** (10 to 90%), and the result is the palette color closest to that mix, on the way from one to the other. Going over again goes further, a step at a time, so you can glaze a shadow into a light or blend two areas without any color that isn't in the palette. On an empty pixel, the color goes down as it is.

A stroke mixes each pixel once, even if it goes back over it. With a pressure-capable pen and **Stylus pressure** on, the brush keeps its size and pressing harder mixes more.

## Clean lines

- **Pixel perfect** (on by default) removes the doubled pixels a curve leaves at its corners, so a 1-pixel line stays 1 pixel thick.
- **Stabilizer**: the line follows the pointer on a string this many pixels long, which smooths a shaky hand. While you draw, the string shows from the pointer to the pixel being painted; on release, the line goes on to the pointer. 0 is off.
- **Straight lines**: Shift-click draws a straight line from where the last stroke ended. Ctrl+Shift-click locks it to 0°, 45°, 90° or 2:1, the isometric slope.

## The … menu

- **Brushes**: select something, then **Make a brush from the selection** to paint with it. A brush can paint in the current color, or with its own colors.
- **Nature stamps**: choose a built-in pixel-art preset. Grass: grass tufts, grass blades, tall grass, bushes, meadow flowers, dry grass, tangled grass, blocky grass, lawn, windswept grass, a grass edge on soil or outlined grass tufts. Leaves: green, autumn and maple leaves, ivy, ferns, fallen leaves, outlined leaves, sprouts, small leaves or clovers. Clouds: daytime, evening, outlined, flat, cute or small clouds. Stones: soft, outlined or gray stones, dark pebbles or rocks in grass. Each stamp keeps its original colors, while its variant, flip and a small shift are randomized along the Pencil stroke, so a filled area does not look like a grid. **Density** controls the spacing: 100% is the default, and higher values place stamps closer together. Dithering, lasso fill, outline and blend don't apply to stamps: they show as off while a stamp is on, and turning one on goes back to the normal tip.
- **Dithering ›**: paint with a pattern that alternates your two colors. Each pattern has a small sample in your colors, and the one in use shows next to Dithering: checkerboard, dots (1 in 4), dense (3 in 4), horizontal or vertical lines, diagonals, crosshatching or staggered bricks.
- **Fill the shape when the stroke ends**: draw an outline freehand, and it closes and fills when you let go. The Lasso fill tool (<kbd>K</kbd>) does just that.
- **Outline as you paint, in a darker shade**: the stroke gets a 1-pixel outline as it goes, on its sides (corners stay open, for a rounder look), in the next darker color of its ramp in the palette. Where the stroke comes back over its own outline, the color covers it, so a stroke crossing another one sits on top of it, outlined. With **Fill the shape when the stroke ends**, the outline goes around the filled shape.
- **Blend semi-transparent colors**: a color with some transparency mixes with the pixels under it instead of replacing them.

## The eraser

The eraser takes pixels back to transparent, with the same size, tip and straight lines as the pencil. To erase only what's selected, select first: every tool keeps inside the selection.
