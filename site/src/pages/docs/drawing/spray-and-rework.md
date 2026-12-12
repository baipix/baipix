---
layout: ../../../layouts/DocsLayout.astro
title: Spray, stamps and rework
description: 'Spray pixels, place pixel-art stamps of grass, leaves, clouds and stones, then rework pixel art without new colors in Baipix: Jumble shuffles pixels, Liquify pushes, expands or shrinks, and Blur can stay within the palette.'
---

## Spray

The spray (<kbd>P</kbd>) drops random pixels in a circle, like a spray can. Hold still to keep spraying, right-click to spray the color behind. **Density** sets how many pixels each puff drops, and **Random opacity** varies their transparency.

With a pressure-capable pen, enable **Stylus pressure** to vary Density from 1% up to the selected value. Spray size stays the same. The pressure toggle and **Pressure response** setting are shared with Pencil, Eraser, Shade, Lighten and Blur.

<figure class="shot">
  <img class="for-light" src="../../shots/spray-light.webp" width="696" height="116" alt="The Spray’s options: its size, density and random opacity." loading="lazy" />
  <img class="for-dark" src="../../shots/spray-dark.webp" width="696" height="116" alt="The Spray’s options: its size, density and random opacity." loading="lazy" />
</figure>

## Stamp

The Stamp (<kbd>N</kbd>) places ready-made pixel-art pieces that keep their own colors. Click for one, drag for a series: each stamp picks one of its shapes, a flip and a small shift, so a filled area does not look like a grid. **Density** sets the spacing: 100% is the default, higher places them closer together.

Pick a stamp from the grid in the options bar, where they're sorted by collection and category. For now there is one collection, **Nature**, which comes with Baipix:

- **Grass**: grass tufts, grass blades, tall grass, bushes, meadow flowers, dry grass, tangled grass, blocky grass, lawn, windswept grass, a grass edge on soil, outlined grass tufts.
- **Leaves**: green, autumn and maple leaves, ivy, ferns, fallen leaves, outlined leaves, sprouts, small leaves, clovers.
- **Clouds**: daytime, evening, outlined, flat, cute and small clouds.
- **Stones**: soft, outlined and gray stones, dark pebbles, rocks in grass.

<figure class="shot">
  <img class="for-light" src="../../shots/stamp-light.webp" width="498" height="514" alt="The Stamp’s options, its grid of stamps open on the Nature collection: grass, leaves, clouds and stones." loading="lazy" />
  <img class="for-dark" src="../../shots/stamp-dark.webp" width="498" height="514" alt="The Stamp’s options, its grid of stamps open on the Nature collection: grass, leaves, clouds and stones." loading="lazy" />
</figure>

## Rework without new colors

Three tools share a button to reshape what's already drawn. Jumble and Liquify only move pixels around, so the drawing keeps its colors and its sharp edges.

- **Jumble** (<kbd>J</kbd>) shuffles the pixels under the brush: texture for foliage, rock or noise. **Strength** sets how far they move. Hold still to keep going.
- **Liquify** (<kbd>W</kbd>) warps the drawing: **Push** drags pixels along with the brush, **Expand** and **Shrink** make a part bigger or smaller.
- **Blur** (<kbd>F</kbd>) mixes neighboring pixels. With **Stay within the palette**, each pixel then takes the closest palette color; off, it makes new colors and semi-transparency. Paint again to blur more.
