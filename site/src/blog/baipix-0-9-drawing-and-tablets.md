---
title: 'Baipix 0.9: drawing, and tablets'
description: 'Baipix on an iPad, with a pen that draws and fingers that move the canvas. Plus a Stamp tool, a mixing brush, outlines as you paint, skew, polygons, drawings shared as a link, and German, Chinese and Persian.'
date: '2026-12-29'
category: news
author: Todo-bai
cover: /blog/0-9/cover.jpg
---

Baipix 0.9 is out. The last release was about making things move. This one is about drawing, and about drawing on a tablet.

Until now, Baipix on an iPad was the phone layout, stretched. Now a tablet gets its own layout. The pen draws while your fingers move the canvas, and pressing harder makes a bigger stroke. There are also a few new tools and brushes.

To be clear, there's no app to install yet. Baipix still runs in the browser. This release just makes it work better on a tablet and on a phone.

<figure class="card">
  <img class="for-light" src="/blog/0-9/tablet-card-light.webp" width="1100" height="826" alt="The frog on its lily pad in Baipix on a tablet held sideways: the tools in a rail down the left edge, the layers and the properties on each side, a short top bar, and the pencil's options at the bottom." />
  <img class="for-dark" src="/blog/0-9/tablet-card-dark.webp" width="1100" height="826" alt="The frog on its lily pad in Baipix on a tablet held sideways: the tools in a rail down the left edge, the layers and the properties on each side, a short top bar, and the pencil's options at the bottom." />
  <figcaption>The frog from the home page. <a href="/app/?open=/blog/0-9/frog.baipix">Open it in Baipix</a>.</figcaption>
</figure>

Here's what's in this release.

| What                                         | In short                                                    |
| -------------------------------------------- | ----------------------------------------------------------- |
| [Tablets](#a-layout-for-tablets)             | Tools down the side, panels that open over the drawing      |
| [The pen](#the-pen-draws-fingers-move)       | The pen draws, fingers pan and zoom, pressure sets the size |
| [Phones](#phones-too)                        | One toolbar at the bottom, bigger buttons                   |
| [Stamp tool](#a-stamp-tool)                  | Paint with grass, leaves, clouds and stones                 |
| [Brushes](#new-ways-to-paint)                | Mix, outline as you paint, two more dithering patterns      |
| [Shapes and lines](#shapes-lines-and-skew)   | Polygons, perfect angles, skew in whole pixels              |
| [Checking your drawing](#checking-a-drawing) | Grayscale, and a count of unique tiles                      |
| [Sharing](#share-a-drawing-as-a-link)        | A link that opens the whole drawing                         |
| [Animation](#animation)                      | Speed, onion skin options, Lottie, sprite sheets            |
| [Languages](#german-chinese-and-persian)     | German, Simplified Chinese and Persian                      |

## A layout for tablets

On a tablet, the tools stand in a rail down the left edge, with Undo and Redo at the bottom. The tool's options sit along the bottom of the screen. The [interface page](/docs/getting-started/interface/#on-a-tablet) goes through it all.

The top bar is shorter. The logo opens the menus, and the drawing's name lets you switch to a recent drawing. Then there's the zoom, and buttons for the timeline, the two panels and Export.

Held upright, an iPad used to get the phone's layout. Now the panels stay closed to leave room for the drawing. They open over it from the top bar, and a tap beside them closes them. The palette becomes a strip along the bottom. A tap picks the color you draw with, and a long press picks the one behind.

<figure class="card">
  <img class="for-light" src="/blog/0-9/tablet-upright-card-light.webp" width="1100" height="920" alt="Baipix on a tablet held upright: the frog in the middle, the Properties panel open over it on the right, and the palette as a strip of swatches along the bottom." loading="lazy" />
  <img class="for-dark" src="/blog/0-9/tablet-upright-card-dark.webp" width="1100" height="920" alt="Baipix on a tablet held upright: the frog in the middle, the Properties panel open over it on the right, and the palette as a strip of swatches along the bottom." loading="lazy" />
</figure>

## The pen draws, fingers move

With an Apple Pencil or an S Pen, **Stylus mode** turns on by itself the first time the pen comes near the screen. Then the pen draws, and your fingers pan and zoom. A palm on the screen no longer leaves marks. If you'd rather draw with a finger, turn it off in [View › Stylus mode](/docs/view/view/#drawing-with-a-stylus).

**[Pressure](/docs/drawing/pencil-and-eraser/#stylus-pressure).** If your pen senses pressure, pressing harder draws bigger, from 1 pixel up to the size you picked. It works with the pencil, the eraser, Shade, Lighten and Blur, and it makes the spray denser. It's off to start with. It shows up in the tool's options once the pen has sent a pressure.

With Dithering on, pressure sets how much of the pattern goes down. A light touch puts down one pixel in four, and pressing harder fills it in.

<figure class="card">
  <img class="for-light" src="/blog/0-9/pressure-card-light.webp" width="1100" height="392" alt="Two violet strokes drawn with a pen, from a light touch on the left to a heavy one on the right: the first grows from 1 pixel to 6, the second, with Dithering on, starts as a sparse checkerboard and fills in." loading="lazy" />
  <img class="for-dark" src="/blog/0-9/pressure-card-dark.webp" width="1100" height="392" alt="Two violet strokes drawn with a pen, from a light touch on the left to a heavy one on the right: the first grows from 1 pixel to 6, the second, with Dithering on, starts as a sparse checkerboard and fills in." loading="lazy" />
  <figcaption>The same gesture twice, pressing harder as it goes. The second time with Dithering on.</figcaption>
</figure>

When the pen hovers over the screen, you see the brush's square under it, like with a mouse.

## Phones too

On a phone, there's now one toolbar at the bottom instead of three bars. It has your two colors, the pencil, the eraser, the bucket, the selection and the last other tool you used. One more button opens all the other tools, with their names. Buttons and menus are bigger, and so is the text. More on the [interface page](/docs/getting-started/interface/#on-a-phone).

The timeline on a touch screen is a strip of thumbnails that scrolls under your finger. A long press on a frame opens its menu.

<figure class="card">
  <img class="for-light" src="/blog/0-9/phones-light.webp" width="1100" height="880" alt="Two phones side by side on a soft violet background: on the left Baipix with the frog and the one toolbar at the bottom, with the two colors, the pencil, the eraser, the bucket, the selection, the move tool and a button for the others; on the right the same phone with all the tools open in a sheet, each with its name." loading="lazy" />
  <img class="for-dark" src="/blog/0-9/phones-dark.webp" width="1100" height="880" alt="Two phones side by side on a soft violet background: on the left Baipix with the frog and the one toolbar at the bottom, with the two colors, the pencil, the eraser, the bucket, the selection, the move tool and a button for the others; on the right the same phone with all the tools open in a sheet, each with its name." loading="lazy" />
  <figcaption>The one toolbar, and all the tools with their names.</figcaption>
</figure>

With a mouse, nothing changes.

## A Stamp tool

The [**Stamp**](/docs/drawing/spray-and-rework/#stamp) tool (<kbd>N</kbd>) paints with small pieces of pixel art. It comes with 33 nature stamps: grass, leaves, clouds and stones, each in a few shapes.

Click to place one, or drag to scatter them. Each stamp picks a shape, a flip and a small shift, so a patch of grass doesn't look copied and pasted. Density sets the spacing.

The stamps take on your palette. With **Palette colors** on, which is the default, each stamp uses the closest colors from your palette, so it fits the rest of your drawing. Turn it off to keep the stamp's own colors.

<figure class="card">
  <img class="for-light" src="/blog/0-9/stamp-card-light.webp" width="1100" height="688" alt="The frog's pond in the editor with the Stamp tool, and its picker open beside it: grass, leaves, clouds and stones, each a small square of pixel art." loading="lazy" />
  <img class="for-dark" src="/blog/0-9/stamp-card-dark.webp" width="1100" height="688" alt="The frog's pond in the editor with the Stamp tool, and its picker open beside it: grass, leaves, clouds and stones, each a small square of pixel art." loading="lazy" />
</figure>

The frog's pond on the home page was made with it.

## New ways to paint

**[Mix](/docs/drawing/pencil-and-eraser/#mix).** In the pencil's options, Mix blends your color into the pixels under the brush, a little more at each pass. It always lands on a color of your palette. Go over it again and it blends one more step. With a pen, pressure sets how much it mixes.

<figure>
  <img class="for-light" src="/blog/0-9/mix-light.webp" width="862" height="448" alt="Three yellow strokes mixed into a blue board, each a color of the Endesga 32 palette: after one pass a grayish blue, after two a peach, after three a pale cream." loading="lazy" />
  <img class="for-dark" src="/blog/0-9/mix-dark.webp" width="862" height="448" alt="Three yellow strokes mixed into a blue board, each a color of the Endesga 32 palette: after one pass a grayish blue, after two a peach, after three a pale cream." loading="lazy" />
  <figcaption>Yellow mixed into blue, one pass at a time.</figcaption>
</figure>

**Outline as you paint.** In the pencil's [… menu](/docs/drawing/pencil-and-eraser/#the--menu). Your stroke gets a 1-pixel outline as you draw, in the next darker color of the palette. When the stroke goes back over itself, it covers its own outline.

<figure>
  <img class="for-light" src="/blog/0-9/outline-anim-light.webp" width="1100" height="550" alt="Three shapes drawn with Outline as you paint: a gray stone, a green bush whose stroke loops back over itself without an outline inside, and a thin orange vine, each with a 1-pixel border in a darker shade of its color." loading="lazy" />
  <img class="for-dark" src="/blog/0-9/outline-anim-dark.webp" width="1100" height="550" alt="Three shapes drawn with Outline as you paint: a gray stone, a green bush whose stroke loops back over itself without an outline inside, and a thin orange vine, each with a 1-pixel border in a darker shade of its color." loading="lazy" />
  <figcaption>One stroke each, the outline drawn as it goes. The bush's stroke loops back over itself, and covers its own outline.</figcaption>
</figure>

**[Dithering](/docs/drawing/pencil-and-eraser/#the--menu).** Two more patterns, crosshatching and bricks. The patterns are now in a submenu, with a small sample of each in your two colors.

<figure>
  <img class="for-light" src="/blog/0-9/dither-light.webp" width="1062" height="368" alt="Two strokes on the canvas, one in crosshatching in two blues, one in bricks in dark brown and peach, beside the pencil's … menu with its Dithering submenu open: each pattern with a small sample in the two colors, Bricks ticked." loading="lazy" />
  <img class="for-dark" src="/blog/0-9/dither-dark.webp" width="1062" height="368" alt="Two strokes on the canvas, one in crosshatching in two blues, one in bricks in dark brown and peach, beside the pencil's … menu with its Dithering submenu open: each pattern with a small sample in the two colors, Bricks ticked." loading="lazy" />
</figure>

## Shapes, lines and skew

**Polygons.** In the [shapes menu](/docs/drawing/shapes/), with 3 to 12 sides, outlined or filled, and on an isometric grid too. <kbd>Shift</kbd> makes it regular.

**Perfect angles.** In the Line tool's options. Every line snaps to the clean pixel art slopes, the way <kbd>Shift</kbd> already did, which helps on a tablet without a keyboard. Lines also snap to 3:1 and 4:1 now.

**[Skew](/docs/layers/move-resize-rotate/#skew).** With the Move tool, <kbd>Cmd</kbd>/<kbd>Ctrl</kbd>-drag a side of the frame to slant a selection or a layer. It moves in whole pixels, with no blur. On a tablet, the Skew buttons in the tool's options do the same.

**Duplicate.** Also in the Move tool's options. It copies the selection onto a new layer just above, in the same place.

## Checking a drawing

**Grayscale.** [View › Grayscale](/docs/getting-started/interface/#the-menu-bar) (<kbd>Shift</kbd>+<kbd>B</kbd>) shows the canvas in gray while you keep drawing in color. Two shades that looked different can turn out to be the same. Your pixels don't change.

<figure class="card compare">
  <div class="compare-frame">
    <img class="for-light" src="/blog/0-9/grayscale-color-card-light.webp" width="1100" height="592" alt="The frog's pond in color." loading="lazy" />
    <img class="for-dark" src="/blog/0-9/grayscale-color-card-dark.webp" width="1100" height="592" alt="The frog's pond in color." loading="lazy" />
    <div class="compare-after">
      <img class="for-light" src="/blog/0-9/grayscale-gray-card-light.webp" width="1100" height="592" alt="The same pond with View › Grayscale on." loading="lazy" />
      <img class="for-dark" src="/blog/0-9/grayscale-gray-card-dark.webp" width="1100" height="592" alt="The same pond with View › Grayscale on." loading="lazy" />
    </div>
    <input type="range" min="0" max="100" value="50" aria-label="Move the line between the pond in color and in gray" />
  </div>
  <figcaption>Drag the line: in color on the left, in gray on the right.</figcaption>
</figure>

**Unique tiles.** With the grid on, the line under the canvas counts the drawing's different tiles. Repeated tiles count once. It's the number that matters if you make tiles for the Game Boy, GB Studio or the NES.

<figure>
  <img class="for-light" src="/blog/0-9/tiles-anim-light.webp" width="1100" height="555" alt="A board of sky with the 8×8 grid on, and the line above it: 1 unique tile. A tile of grass on soil is drawn and the count goes to 2. Three copies of it go next to it, and the count stays at 2. Then a tile of soil under it takes the count to 3, and its three copies leave it at 3." loading="lazy" />
  <img class="for-dark" src="/blog/0-9/tiles-anim-dark.webp" width="1100" height="555" alt="A board of sky with the 8×8 grid on, and the line above it: 1 unique tile. A tile of grass on soil is drawn and the count goes to 2. Three copies of it go next to it, and the count stays at 2. Then a tile of soil under it takes the count to 3, and its three copies leave it at 3." loading="lazy" />
  <figcaption>A new tile adds one to the count. A copy of a tile you already have doesn't.</figcaption>
</figure>

## Share a drawing as a link

File › Share link copies a link that opens the whole drawing, with its boards and frames. The drawing is inside the link itself, so nothing is stored on a server. Send it to a friend, and it opens in their browser, ready to change. They get their own copy, and yours stays as it is.

<figure class="card">
  <img class="for-light" src="/blog/0-9/share-anim-light.webp" width="1100" height="640" alt="A shield badge drawn in Baipix, shown in the viewer for websites: the toast Share link copied to clipboard appears above it, then the arrow at the bottom goes through the boards, 1 of 30, 2 of 30, and so on, each one a shield in another color." loading="lazy" />
  <img class="for-dark" src="/blog/0-9/share-anim-dark.webp" width="1100" height="640" alt="A shield badge drawn in Baipix, shown in the viewer for websites: the toast Share link copied to clipboard appears above it, then the arrow at the bottom goes through the boards, 1 of 30, 2 of 30, and so on, each one a shield in another color." loading="lazy" />
  <figcaption>A drawing with 30 boards, opened from its link in the viewer for websites, which came a few days after 0.9. The arrows go through the boards.</figcaption>
</figure>

A very big drawing doesn't fit in a link. Baipix tells you, and you can send the .baipix file instead.

## Animation

A few things for the [timeline](/docs/animation/animation/) since 0.8:

- The timeline shows how long the loop lasts.
- **Speed**, in the frame menu, makes the frames you picked twice as fast or twice as slow.
- Sprite sheets can have space between the cells and a margin around them.
- You can import a sprite sheet with its JSON, and each frame keeps its own duration.
- The [onion skin](/docs/animation/animation/#onion-skin) has two new options: **Active layer only** shows the ghosts of the layer you're on, and **Tint** can be turned off so the ghosts keep their colors.
- [**Lottie**](/docs/animation/animation/#export-as-lottie) export: the animation as a vector .json, for websites and apps that play Lottie files.

## German, Chinese and Persian

Baipix speaks German, Simplified Chinese and Persian now, eleven languages in all. It opens in your browser's language when it knows it, and you can change it in [View › Language](/docs/view/view/#language).

Persian is the first language written from right to left. The words are translated, and the layout will follow later.

<figure class="card">
  <img class="for-light" src="/blog/0-9/languages-light.webp" width="1100" height="688" alt="The eleven languages of the editor, each written in itself at different sizes: Deutsch, 中文 and فارسی, the new ones, large and in violet, with 日本語, Español, Français, 한국어, Italiano, Українська, Português and English around them." loading="lazy" />
  <img class="for-dark" src="/blog/0-9/languages-dark.webp" width="1100" height="688" alt="The eleven languages of the editor, each written in itself at different sizes: Deutsch, 中文 and فارسی, the new ones, large and in violet, with 日本語, Español, Français, 한국어, Italiano, Українська, Português and English around them." loading="lazy" />
</figure>

## A few smaller things

**Guide layers.** In a layer's right-click menu. The layer stays on the canvas to draw against, like a ground line or a few notes, but no export includes it.

**Several drawings at once.** In [Drawings and in the Trash](/docs/getting-started/files-and-saving/#manage-your-files), tick several drawings to delete or restore them together. One Undo brings them all back.

**Scripting.** A script can drive Baipix through `window.baipix`. It's meant for repetitive work on a drawing you made, like a second set of colors, or every board moved to another palette. You see each step in the editor, and you can undo it. The [Scripting page](/docs/reference/scripting/) lists the calls.

**Recent files.** The menu of recent drawings shows a thumbnail of each one and when you last changed it.

## Thanks

A lot of people worked on this release. Thank you.

- [@mykola-lp](https://github.com/mykola-lp) made Stylus mode, pen pressure, picking several drawings at once, the crosshatching and bricks patterns, the nature stamps in your palette's colors, sharing a drawing as a link and the Lottie export, and wrote a browser test that found a timing bug in saving.
- [@Daronely](https://github.com/Daronely) translated Baipix into German and Persian, counted the unique tiles, made guide layers and the onion skin options, fixed overlapping saves, and added `npm run verify` for contributors.
- [@jalal-sadat](https://github.com/jalal-sadat) made the tablet's top bar and the thumbnails in the recent files.
- [@RajGahoi](https://github.com/RajGahoi) added the loop's length, Speed, and the sprite sheet options.
- [@jay23606](https://github.com/jay23606) made Grayscale, and fixed the palettes menu right after the Stamp tool broke it.
- [@zh-Translator](https://github.com/zh-Translator) translated Baipix into Simplified Chinese.
- [@Ben8t](https://github.com/Ben8t) made scripting through `window.baipix`, and its guide.

Since Baipix went up on GitHub at the end of September, 16 people have sent changes to it, and 25 have given it a star. A big thank you to all of them.

<div class="post-end">

## Try it

There's nothing to install or update. Open [the editor](/app/), and your drawings are where you left them. If you have a tablet and a pen, try it there.

The full list of changes is in the [release notes](/changelog/#0.9.0), and what's coming next is on the [roadmap](/roadmap/).

If something doesn't work, or you'd like it to work differently, [tell me on GitHub](https://github.com/baipix/baipix/discussions).

</div>
