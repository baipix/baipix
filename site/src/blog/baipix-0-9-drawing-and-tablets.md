---
title: 'Baipix 0.9: drawing, and tablets'
description: 'Baipix on an iPad, with a pen that draws and fingers that move the canvas. Plus a Stamp tool, a mixing brush, outlines as you paint, skew, polygons, and German and Chinese.'
date: '2026-12-21'
category: news
author: Todo-bai
cover: /blog/0-9/cover.jpg
draft: true
---

Baipix 0.9 is out. The last release was about making things move. This one is about two things: drawing, and drawing on a tablet.

Until now, Baipix on an iPad was the phone layout, stretched. It worked, but you could tell it wasn't made for it. Now a tablet gets its own layout, the pen draws while your fingers move the canvas, and pressing harder makes a bigger stroke. On the drawing side, there are new tools and brushes, most of them things people asked for or that other editors already had.

<!-- picture: the frog scene on an iPad held sideways, the pen mid-stroke, the tool rail on the left. Light and dark. -->

Here's what's in this release.

| What                                         | In short                                                           |
| -------------------------------------------- | ------------------------------------------------------------------ |
| [Tablets](#a-layout-for-tablets)             | Tools down the side, panels that open over the drawing             |
| [The pen](#the-pen-draws-fingers-move)       | The pen draws, fingers pan and zoom, pressure sets the size        |
| [Phones](#phones-too)                        | One toolbar instead of three, bigger targets, a timeline for touch |
| [Stamp tool](#a-stamp-tool)                  | Paint with grass, leaves, clouds and stones                        |
| [Brushes](#new-ways-to-paint)                | Mix, outline as you paint, two more dithering patterns             |
| [Shapes and lines](#shapes-lines-and-skew)   | Polygons, perfect angles, skew in whole pixels                     |
| [Checking your drawing](#checking-a-drawing) | Grayscale, and a count of unique tiles for game consoles           |
| [Animation](#animation)                      | Speed, the loop's length, sprite sheets in and out                 |
| [Languages](#german-and-chinese)             | German and Simplified Chinese                                      |

## A layout for tablets

On a tablet, the tools now stand in a rail down the left edge, with Undo and Redo at the bottom of it. The tool's options sit along the bottom of the screen, where your other hand can reach them.

The top bar only keeps what a finger needs: the logo, which opens the menus, the drawing's name, which switches between your recent drawings, the zoom, and buttons for the timeline, the two panels and Export.

<!-- picture: the tablet layout, landscape, with the rail, the top bar and the options at the bottom. Light and dark. -->

Held upright, an iPad used to get the phone's layout. Now the panels stay closed to leave room for the drawing, and open over it from the top bar. A tap beside them closes them. The palette becomes a strip along the bottom: a tap picks the color you draw with, a long press the one behind.

<!-- picture: an iPad upright, the palette strip at the bottom, the Properties panel open over the drawing. -->

## The pen draws, fingers move

With an Apple Pencil or an S Pen, **Stylus mode** turns on by itself the first time the pen comes near the screen. From then on, the pen draws and your fingers pan and zoom. A palm resting on the screen no longer leaves marks. If you'd rather draw with a finger, turn it off in View › Stylus mode.

**Pressure.** With a pen that senses it, pressing harder draws bigger, from 1 pixel up to the size you picked. It works with the pencil, the eraser, Shade, Lighten and Blur, and the spray gets denser. It's off to start with, and shows up in the tool's options once the pen has sent a pressure. Pressure response sets how fast it grows.

With Dithering on, pressure sets how much of the pattern goes down: a light touch puts down one pixel in four, pressing harder fills it in.

<!-- picture or short video: one stroke going from light to heavy, thin to thick, then the same with dithering. -->

When the pen hovers over the screen, you see the brush's square under it, like with a mouse, so you know where the first pixel will land.

## Phones too

The phone got a lot of small fixes along the way. There's one toolbar at the bottom instead of three bars: your two colors, the pencil, the eraser, the bucket, the selection, the last other tool you used, and a button for all the others, with their names. Buttons, rows and menus are 44 pixels tall, the size a finger needs, and the text is bigger.

The timeline on a touch screen is one strip of thumbnails that scrolls under your finger. A long press on a frame opens its menu.

With a mouse, none of this changes anything.

## A Stamp tool

The **Stamp** tool (<kbd>N</kbd>) paints with small ready-made pieces of pixel art. It starts with 33 nature stamps: grass, leaves, clouds and stones, each in a few shapes.

Click to place one, or drag to scatter them. Each stamp picks a shape, a flip and a small shift, so a patch of grass doesn't look copied and pasted. Density sets the spacing.

<!-- picture: the frog's pond, made with the stamps, and the stamp picker open. -->

The frog's pond on the home page was made with it.

## New ways to paint

**Mix.** In the pencil's options, Mix blends the color into the pixels under the brush, a little more at each pass. It always lands on a color of your palette, so going over again blends a step further without leaving the palette. With a pen, pressure sets how much it mixes.

**Outline as you paint.** In the pencil's … menu: your stroke gets a 1-pixel outline as you draw it, in the next darker color of its ramp in the palette. Where the stroke comes back over itself, it covers its own outline. Handy for drawing shapes quickly with a pen.

<!-- picture: a few strokes drawn with the outline on, a rock or a leaf. -->

**Dithering.** Two more patterns, crosshatching and bricks, for floors, walls and fabric. The patterns now sit in a submenu with a small sample of each in your two colors.

## Shapes, lines and skew

**Polygons.** In the shapes menu, from 3 to 12 sides, outlined or filled, also on an isometric grid. The sides are drawn as clean pixel art lines where they're close to one. <kbd>Shift</kbd> makes it regular.

**Perfect angles.** In the Line tool's options, every line snaps to the clean pixel art slopes, the way <kbd>Shift</kbd> already did. Useful on a tablet without a keyboard. Lines also snap to 3:1 and 4:1 now, drawn in even steps.

**Skew.** With the Move tool, <kbd>Cmd</kbd>/<kbd>Ctrl</kbd>-drag a side of the frame to slant a selection or a layer, in whole pixels and without blur. On a tablet, the Skew buttons in the tool's options do the same without a key.

**Duplicate.** Also in the Move tool's options: it copies the selection onto a new layer just above, in the same place, ready to drag, flip or turn.

## Checking a drawing

**Grayscale.** View › Grayscale (<kbd>Shift</kbd>+<kbd>B</kbd>) shows the canvas in gray while you keep drawing in color. Two shades that looked different sometimes turn out to be the same. The pixels themselves don't change.

**Unique tiles.** With the grid on, the line under the canvas counts the drawing's different tiles. That's the number a Game Boy, GB Studio or NES tile budget counts. Repeated tiles count once.

<!-- picture: the info line under the canvas with "12 unique tiles (8×8)", the grid on. -->

## Animation

A few things for the timeline that came in since 0.8:

- The timeline shows how long the loop lasts, and how long the frames you picked last.
- **Speed**, in the frame menu, makes the picked frames twice as fast or twice as slow, and keeps their rhythm.
- A sprite sheet export can have space between the cells, a margin, and a size rounded up to a power of two.
- You can import a sprite sheet with its JSON, from Aseprite, TexturePacker or Baipix, and each frame keeps its own duration.

## German and Chinese

Baipix speaks German and Simplified Chinese now, ten languages in all. It opens in your browser's language when it knows it, and you can change it in View › Language.

<!-- picture: the language card, like the 0.8 one, with Deutsch and 中文 in violet. -->

## A few smaller things

**Several drawings at once.** In Drawings and in the Trash, tick several drawings to delete or restore them in one go, with a single Undo.

**Scripting.** Baipix can be driven from a script, through `window.baipix`. It's meant for the repetitive part of the work: a colorway of a board you drew, a hurt or frozen version, every board remapped to another palette. The editor shows each step, and every one can be undone. The [Scripting page](/docs/reference/scripting/) of the docs lists the calls.

**Recent files.** The menu of recent drawings shows a thumbnail of each one and when it was last changed.

## Thanks

A lot of people worked on this release. Thank you.

- [@mykola-lp](https://github.com/mykola-lp) made Stylus mode, pen pressure, picking several drawings at once, the crosshatching and bricks patterns and the nature stamps, and wrote the browser test that found a timing bug in saving.
- [@Daronely](https://github.com/Daronely) translated Baipix into German, counted the unique tiles, fixed overlapping saves, and added `npm run verify` for contributors.
- [@jalal-sadat](https://github.com/jalal-sadat) made the tablet's top bar and the thumbnails in the recent files.
- [@RajGahoi](https://github.com/RajGahoi) added the loop's length, Speed, and the sprite sheet options.
- [@jay23606](https://github.com/jay23606) made Grayscale, and fixed the palettes menu right after the Stamp tool broke it.
- [@zh-Translator](https://github.com/zh-Translator) translated Baipix into Simplified Chinese.
- [@Ben8t](https://github.com/Ben8t) made scripting through `window.baipix`, and its guide.

<div class="post-end">

## Try it

There's nothing to install or update. Open [the editor](/app/), your drawings are where you left them. If you have a tablet and a pen, try it there.

The full list of changes is in the [release notes](/changelog/#0.9.0), and what's coming next is on the [roadmap](/roadmap/).

If something doesn't work, or you'd like it to work differently, [tell me on GitHub](https://github.com/baipix/baipix/discussions).

</div>
