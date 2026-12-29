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

**[Unique tiles](/docs/view/view/#unique-tiles).** With the grid on, the line under the canvas counts the drawing's different tiles. Repeated tiles count once. It's the number that matters if you make tiles for the Game Boy, GB Studio or the NES.

<figure>
  <img class="for-light" src="/blog/0-9/tiles-anim-light.webp" width="1100" height="555" alt="A board of sky with the 8×8 grid on, and the line above it: 1 unique tile. A tile of grass on soil is drawn and the count goes to 2. Three copies of it go next to it, and the count stays at 2. Then a tile of soil under it takes the count to 3, and its three copies leave it at 3." loading="lazy" />
  <img class="for-dark" src="/blog/0-9/tiles-anim-dark.webp" width="1100" height="555" alt="A board of sky with the 8×8 grid on, and the line above it: 1 unique tile. A tile of grass on soil is drawn and the count goes to 2. Three copies of it go next to it, and the count stays at 2. Then a tile of soil under it takes the count to 3, and its three copies leave it at 3." loading="lazy" />
  <figcaption>A new tile adds one to the count. A copy of a tile you already have doesn't.</figcaption>
</figure>

## Share a drawing as a link

[File › Share link](/docs/getting-started/files-and-saving/#share-as-a-link) copies a link that opens the whole drawing, with its boards and frames. The drawing is inside the link itself, so nothing is stored on a server. Send it to a friend, and it opens in their browser, ready to change. They get their own copy, and yours stays as it is.

<figure class="embed">
  <iframe data-src="https://baipix.app/app/?embed=1#share=7Z1bb-u6coD_yoGfvQByeF9vRdH2oUUL9AB9KTYKX-T7PbZj52D_98KShqJI0U4ceUdOhAWsyORIonj_hsPhPzqj9W7Z23d-d_q96WZ66nQ7x2T3Ml2vOr-h21n1lknnd-ffk5f9rve3fm84Tl463U5_3dsNXzq___cf1-6n3c502PndGa4H_7c8bV5XsF-PXqfJadOxT14kvfEh-bVIxslq2Ol2XqfD_aTzm0G3M0mm48k-u-4N9tNj8h-9c7Lr_JbdzuJy9c_rw2p_CVDdTr83mI9368Nq2PlN3J__M32Z9hdJ5_d-d0i6nV2yGl5u-UdnMz0li79P35LOb93tjHubzm_yZ_5pl_jR9HJXOfHHsdj2Ot007j-rs-aUvv-cPeywGfb2yfCf9p3fVBnFKTVEEgndzqa3SPb75PKieXLu_O68vCbJfppQ2el2BuvFenfJXg6aEk200F0OmoMRhIjLJZNcSKrSSwPMCHq5FIYSAWmoEIYqatLblCFC88ulpFwbkslypTm_XBrKtJSaXS45E5wblV5yppVKBThwJhRcLonhBmSaHGmMkUxnaSCKAvvjz7xksqqRFn76G3NwM96eViNRFP9_HfaL6Sq51JpyOS3Wg3ky7Pwe9RYvSbez3vQG0_05rVM2d8jl1RSIJEz-0e3sDqsslPIu7fIu6YLs0i50SZfnfwHyC53_pfYCYyjKUryZErwbL1SXduklgOcXAgNkfsHbgOsBNscwRvmZbLO9KAgeFJb2ytMWsC1xmdcFyv_4s1tdJ3dvffZa1Mn_ni7vr4-GU6KYyZqNYVLp7JICMGayUABOjFthuSxXWPAr7OUf6_L0b-nLs4jsg1n-u5RZhYD2BYgnQMGTyKq5IyDTC0wG6cpcgHZZVpgkveB54DMLXP3ErHy-MpLfFQmfjCxVBJ5HqrzClqoRTwPSSoZ1N6uBNoI7L-R5_bWROn-ezgMAX4ASINPLS9OJNuuX_eI8LJr1v_YGnxhnqpot5eC2W43tldoGSqVticT2W4274jalGlOffocu958Qzen9cTciRU7_22L98lJrFxrmOsvbp-0xZbm3JHmFIV1qnEArnv7QtqGRLiNXfmTyVy4Ei9fDw2yf7Ivc-Zdlf5Es_7b-7MwHx5Ry3rA0b0gX7AV29zii5OEUJzHUEUg_NxJub8AnuG8oCeAThP9E-8o6QgRWWJ6_imNhU-ezmfPZ1BVgXr4wVwCcz7NPIJ5kKeLLE4HvEhjA_ZdLvyZorApXmvZRbMnMr7yfqLSEc-AmYxhiOKgcXJhgIu9npQIjSrVa4awRsErxPOk8zDAoZRg12A10oSvyvwwjaHGV38Hyv-Hv8JbLlcYRSeHIRNOh7FIQ2d907MqSlAfw_AIl08FMYExWUfIY_6E4IsMdD9coSvKHUCWi5f66Oe2PRbn_fdPbzRfJZ3r1ouQNY1QxJSLFja2EYc8Dl8LN8wfKOCGc4s6Hg0xCEZ7PZBhJCzG_uIQY9cef6Yd_THexGZ02p8Ms0F0kp02y279Td8F83QWFZikvuI5pLzRTlAit-c_VXpxezPqt1V78-IAmaS_Or-v9qC7tReXwrDRQLSXPLhnTjLXai0YLtNqLp9devFFCeV3ai6pm22ovspyeECZnh_q0F2EX-szaiwmdndQDtBc4pkS0F3ZigyOJr1sAnCUxrMRICxa-8V47NgeI7HM5uBGuqsMK4Nuo-9YvZ_9vrICYwHTGdjUqIK7qF9KWwxA5GSba4OcoDBFYJ0vfI70v1sqvgjR_rMDHB8o01GxQNwHCzU-3UpYeCn6t_cDDsSjyviNXDtxFyefBuT8KKHmzW78TkWmAyA1b3zfyGiJTQbX5sYg8YcfZElpE_vEBDULkyaUl7Gtb4BdEcp22IKIENVkjlYwTI9LmqJkmgkOLyI0WaBH52RF5Io5bOa0LkauabYvIeU7L6YnNalzgD7rQp0ZkNeXLef2IjGNKaW3MtCveNQAnI_G6ruVyv3kscDIW6CaeBwwZuxcM3-ajwykAw916PZ8m72RD4bMhNGz5lHLeWn9H4dCsTqRdP20DmgSHveTg9kqfgkOtDCeSpG0QFNfMyIuu21CthEkFCFWGGd7CYaMFWjh8ejjsL5fktTY4rGi2LRzmOT1I9AFqg8OKLvSp4XBIqDk_YP00H1NKWGH4s3OZjGdkMuqJ5WO5jEOtC3YhOhlzHzqNSSKG_eLjU-L4NZruXva_Nrt7t82Cbhg7GWjZKcpOo_1ZGnee2u-vV5_oZwubey0VpUplOUUMIWV9nFQ4JWH59CAbM5wAfUtA-QL-I4NX-AHCF_Df6b8yEGDebyB-wC0B6guU78h7zHzOUxLIejtMByvDD4v2eWN53i4ezMs8TXg6WtidNpgyiqBGkdyKTTgaL_DDAbs5O-jgKHObmK3BDT4VvnMA8z8_AOTb-YG5bktIOwHu8GsBWnh32DkA9wL8RDCsIMyLoJG_tuBLEdFaPklgRmtbnjWCckKdLZtp5wsCtJSRbXPKfiHFjspvAjmP8TyTnKZQkBrl-RTHSlBfQnoSxhfQHp4qTyDgV-ELgCfAmyoA1yP5F0fyuyIhHimuQbbyIql2Io0fKZ1ISv1Y7sYy_EqJIQJlkeEvs6Gs-qv4UDR97ffW9e2mrti7Kk25FUrb-jS2toxY06IrlFhfekVtqphNqbCpV_aLpInm7Gy0HSU1Lq4GHWCYyzqtHxb_wFVaIFqb2I_PsrKK5sT8bcWTByykcgCiSGnWc9nZ8m5bY9-uM6VCkXe-ohvdo1zUEFdbjURdWlCwjw0C3PmBHald-Pa2uxZjeYlKMV3GUxEwiNfMRU8J8-ClUGJnwaHtrUaSTnOV2TmmnWOUDXMFXqAahKKCzs0mS_FuTjMJd5I5XcjXo0_mg_Xu8t9qv5v2D_v1ewk9WN1krFmEDrz1bRUn9CWj_ZeW1r5bQEBrlauXpSy0eWqt6S0S2IKwRWMLyxafLVA7f-BxelotepzUR08VLqtw_Ey180JyLXRLT18t0NLTM9HTegUvs9pWIysa4Y-lp812DrJOevI7wKehp-04IatH0BMB0FCqbUCkP7W2w6YPIO4uOZ5H4OQcsMBxTRJy9aP7uxhM7Ehp19zsW6y2097ljtbcVZTizdx7T-mh1NGDcu_3-wSuvoLHEieD7xDBt1bnx9UsFLcKQd0oRrvzFUhsiXY72R31pF8_L-aXRGsR8QkHzEK16yEK7KDiLGRDCpV5y8SlGZXCJKT4mDZkmQ-xHGdxosvS2yxlC8fsiuFtPM18VjxY5rdSJ4J3rZUiy4vLiXDtf8B_nM4Xm8B_uckvNVo3oI8ojs-9xGC_msug4UTxWTingFLeAX44sHsXsOHteJ75mLxMduNk-EvcjccNW8AGHXWexClQYkCTn4rH28kLOZ8mLR5_t4BG4_F2sn8b8s1X7v1s8bjF4xaPr-HxdnLovU02D93J-TPxeDs57g9v579s52Zz8Xg7eT3SiX4AHlOgQHVJTcAkRwNqHw1tALi79zCAuwRTsp8VV8fiQMJ9KPgR4JKpSGHnsq0v3jxPYnvcPngd0Kg8IcVqK3EvBHqEDaNKNsX2ixUucF5siu9iFrZTgxizUHIvtPCGrekxFnVn8-PX9LaTc7LpbVto-W4BDYeWt_NZrGq0iDQaVK460zxtnIYqxQGy5qKMEJy10PLVAi20PBG0TIncsFF9FpFhI_yp0DKlejAb12oR6XWAzwItU5iQw9sj1vSYUEyzEFropeSsISJOppEWSrsBq_jC2h_GAIRa474YoVAnogkCJVqimEWMkWihsdnJkL8ClzDNpYVYv-ysi9ogwhqNfmUEWExjd2IanxHXf3MJ0-DutSXesLUlplvHMlFMm_LTad-uLX27gGZj2lToBRV1YRqotPVlTUBwTdNLAKWphGzM1oII3mLaVwu0mPZMmCb3x319a0sVjfDHYppi_LirD9PCDvBpME3vxvIBTl40oVJz4WEalGqbiyd2OHOP6iyBjbtfTXgR1tTNnadbw0HtRCgX6FTFHdQX8BMjYgKiItVWwHfoV1TT-C627dQI-jp-NI6hISfkq1glc8MSAEVPjbCfj7cETvHsTkV8uPEDfFvaNEKWMOvejW7ipBcQs-C7ezVMNGw1jLPWB00cs3qz8_b4aMwi3ZLrtK5rFV0HQvFvFPBIHkozHNz-n-IUgrpKMktv-Bhr6yD8ZLs9vR2e0x49Prb2yWRXG2SFZuTpzANAmnSrW9WWeQVehYSgQuYef2SOBj4gQTH1LQjqCiC52XiFoL6xwFc64PQLxiMa-k6iyZsPS23wHaLh1jsUJW6sCLy1WneYRS1y3wbum1x0AuZEuCAHSFAIUKCsJMcGmR9nHZ9PDcbnF1rfuleVj4omec-swqPCU2baWAn2frrrWFRZCyTby8UP3N5Oh6seOdW55nVtv0yWwwZhSmG3ZjdsvQuZPgVT0V1E0-Rw4uIv2sdmCtDVTrcbQsZ78OSmgD87Lwn4OPahFaubT7iKhIEgfr-7hy3fFpWVdGoxaOJKl9GKnPiDmSutdC7bWE6qpKBohF9kNa90xUnQxTv3KEsO91osSj07vkQtFt8LaYGjUGEaBmm6dUMSh7Tx9MhOLaQ1J-AHQNpkMxtNa4I0bSgoKtM2RogUSucnzxNliM7PDgYtVAtpLaS1kFbdIKen9fhYF6RVNbgfCWmz1zFZ1AZpFR3d00DaXI_1a_2QpjQ1EowHaRLLD9EjcHgRwApGxAwVA-zBC_6RG64aMvo3uE_-DjdU5jv3i4qZuP3MYp_s5YMpEVz8cikrnR5UGUwGv3nEgDL4HZxr8R0E_XzjEDtLaztdcnV0Rp2_b3q7-SL5pB7LL1KsjMxyhqV4O48O5uLoRceexaEZvxOy1WB46EXtTe-GbCmaBdkCrjgz-fGQvVq-zOYPhmyHad5jXgpBiG0gURDXfkBA5sHG5duofttGFRNW3sfrxnzm8ISAt4NvCAA8yIf3EHmY4RHD0ksRqtgBWtvpevv2OqhrhZMxqpgS3gkv-bEuzmEvpZlm5oTZqWngORezqFWPHWnBz5TEJcApCY_0XAF9S-CmKepN_L3PVhX52M8mKHHgtcjgznebggYpfvdBgVcNOvW1yOvWnuRqLPVjb9iC8iAkxea0CpP4BGUz3dBJbcagFU0JSFqzPWNQ2Q3NQnk3NBAtgDYtPei6JpvpRJajGRjHkLKQY9dZRcfFS0VF4uxiGJD4pH072-tRfQuVYX8VZmdo9el0zVDMAStJ14_JPdmZSuxNmw7T0Y_fLcXLI_bjEcENZyUFCxO6XBs8Q8_SGqXV91YAXOWSJKlYL6wUdAOqltCsoAsQynty8Gr_idcgtPLjrq51khsfFb3BzVcW5C8yYIq1ENeNvLBRf_dog1PqGZwiplHmZS-NFFxAgoGAqMjvAIzBMVQNGBLTEhyxgb_xwtwSCBJXJVgydMW_Iq4k3a9gO_zuuKqPiQyOjrR2u-_FVeXjqoKG4apq3djEcfWQzN9GLmK0h0eWAvxXPv_hkdvpMekdxq0dQHMCbtsBfEL7EhgDoCTz76yaJVUJ-A_wFTBWJ-X9Fl7afX92frz_rf5zfE2Q9uQxPe6mGDecRv5-6JTK7fR1cz7XpqUhnAM32ZhCDIe0w78ss2opc2sHxjRjrYnD1wq0Jg7NNXE4HVaT2k6krGpwP9LE4Tzb0G196p2wo3saE4e3ad8MHmPiYCgp50Paf7_zNEruEa618bPTK7zXbiANKNpVEuDYaiMwoHRuZDrSUHdad11Zco_65cM3xJRR71J3Xb3hw5YRH37DNZXdzRv9fC_lP_UM9fEvmKhifEaOY7l_rM6KcsssBGuX9QYmg9M8JWZodMM0VmLhbwRgvi7sXdqjdwtW6sL8319ouXEzbf5v5uvM8C9ELX5nlKw3yXfXnZnddDPydWfJabNY75K7D3VVqlmaMwmtZ7Go5mwG-3m__2gtSlq9W89if2FAYEXSKM9iM7abtQ6g7zXnaD2LPSiS3xUJ8cin9iw248vl266-jfCtA2ibs4Jsj_06N8Pf4QBa5soIZ3M4FHNQ_GH7NY8ci9jSlNzpID-orQjHGghCFA_ep3xpYe26SXxyL_vJJNi-_Ri305AuEHIX9OxgbWfyGMA81E01HczlNszxyqWV2iUwgTYAWdzqUTDF4K6uWL1O9tlRFdRMseN6Ux-VVy_bOses4uQ0cr4TI5W-9aAoPCgIneEPYZXN1rqR2oNLQVgVsyPB8gAoJERxGinPAwTG0jQ2fS_Lz1tNU8Tyo17TtIq8Ld17gmmPvR0Ds_9Bb7dfj3e9zeR-HtQNs6SQqnWBFudBPWcqaXnwuwU0nAfNIFm1nqYLDGh5sOXBxvFgb3OEc22bC1pP00XO9teD-aY-HnxeT9OzwXY2XDxiA0LoaRo4w8UWf8UtLTXl4C-CEMWlOAyw8xe73Em-Z4jI8wqtLtIIledZuqDJ4quvQ70mwxo5z7HJNYYC4bLMeYYRyRWpAHFrgyCyug_ZwatpueNgDqhj4GmHLbrcklYQgWY9zI_AQZmHEdk7bweCHWeyRwUCNBdg5Uh8sfdYZh8H9pH4ipIgBoKTJ4HQRz6H5IGXlqbuxNP-bLIc-HjaP4x_TTLMvBdOG7ZYqaB1_RaH00StDucWTr9bQMPhdLQk-15tcAqEgWRZ0yKUp265lTZKynSXqDLsYlNoWjj9aoEWTp8JTsej_t7UZi1d0Qh_LJxORuvBvkY4DTrAp4HT6fTt7fgIi2mhGfPcD3LA9bM7B9asolrU4fmFP-bagQQD3iVQemT2lk-nlUc9yMxmydk9ArUu693yimBldVS48lp25XO5kLZaYS3UdlncCcgVDJBBMg4q2YaVrOvL7NABO13It464f_NWy_IdKNSyGQ4RxbZKXJGl1gjZpsp9apFKijfIyKsBbrwS6I1XQPC5xS6tbPuMgWg-p7s57mLGwXImEp8ZX_ZJb3i-lxdNwxYzlWy9mMV5cb7bvby2vPjdAhrOi4vkbVWXcet9zsJbXmx5seXFq7y47B1MfbxY6UD8h_Li6rQaQW28eNOJeIN5cT3tjx60w9Z3Ik6L1S0c6mg-fw7H0cAQ1d-DiwxhTxxinoAdEcCzWOXeo0uCbgCOR9JLbeUN7m4--52-oP9XeWkvCfJrAnYZOIi5Zp1ce4jdGIqZTDHlFI_jxd3U1lCYY-5w60o-PlHZLKXZ1rgsW7j6cOYqzhb5yi2QxPozKWYXVS4Oodx2mY21k7-shoQR1K1rkHNoeSi_IcSc65IBPM-FLSo7Cf2YIJQi0GY4e7FwBdGdEvOE3PXrQBifiH4wAiFxLZKn_65EivxF3hdlkTK_k_p3sjyylLvKpjqLtHWA2WLnXe5GoDF2dvu9W2GH_HW293UFo-nuZf9rs_uVN4E7XZ8b3SylwcUislUaxJQG28OKrl18-6QvOUM4BZN-pzIAmuZJY8IAa33JVQlQX6B8B04MavMlN9vJmZnUqSjiRgItu9tpFUVfryjiH88PzHVbQtoJAOevdWDhO3izEzruBfiJsGqb6HTb-_sxF2-zFyMXh7oMGRgRXKY9rjZCKsnTJT3JiREq6-yYkVy1VvZfLtAqpp5JMbU_vR1qO368qhH-WMXUYbOZjOszZAg7wKdRTB2nKx3su63Byl4wIbWhZbNr6ppdo4rH7qkNhmnXDj9VawjH-ryYOdmh0WpJ8LEU32NPRkMtVuUOaBvgzg_sSO0qwJirGrJzL9TN-Gopk6toUFXDIF4zX4cnc67TvkEzSsr70Bmxs2BrGGDckhEWsq3mj9o5Rtl1mcALjvootP9ws4kVOhlH1ybhTkBPtsezCfYnr3eX_1b73bR_2K8_COrB6j4lrGGkLq_6rmJGXwzYfyqpn94WpNa9yi21NSEgoLZmLe-fV9vVoi6KooxzIrgzVXPG0bRhEE0kbSnqywVainominpbzQ6z-g5CCxvhT6WoOXmlk1N9FBV2gM9CUXNqSJL8RRRFpD_FtsOmDyKuP2E8Qcs93rl07hU4jq7xdzGYlM7ItCvQzH1I4YrLHa25v_xa8mqV_y09lF45MeN9AldfwWOJk8F3iOBbq_PjahaKW4WgbhQjMLyTRP1nzeFktsv6uTG9pEQx6TbRUn1kFq6FUyZgB5W8sWKe4Aq23Vytcr_4ChsyGoRznMWJdFUaCtoW9viFfLs17hzAW20tFHatq3hmfsq5e7wDFOek4-AK_uO0tdT3Xm7yS41uvEi-wM4Ln3pg-9VcJnW75-SCsXMKKOUd4IcDu9ed14jvhoHtOx6L9mlMbtiCtqGtS68oJs8ZnMiixeTvFtBsTJ7z05Qc68JkLghQmvl1Fpxyli42as5N7tLLSGOg3TX99QItJj8RJs_FUu9qc_Fc1Qh_LCZLnuynNbp4DjrAp8FklYCePwKTpRZalPbiMcnxdDAfEW0A4FqXG8BdkrF8zP0zj4KxOJBwHwp-RMlAHh1pMRZvnno92AQbCGpeFzQKTxeyq6-lLbgCTbPDKHDvsl-Mjp-ZlHeyy7h3PvIIu1DyWXihDVvjM7J1-RSHF7OSo5cWXr5bQMPhpbdaq3VtlpJCU0Izp_PksmafNjhFjSGZDwpNtTCGtPDy1QItvDwTvPTldMtrg5eKRvhj4WWwWCWLGi0lgw7waeBlqPpr9gh4EYKDIiG8ZIcc43wbJ9VIDXZRxY6fHmdYu8QYiFBr9BcjFepENEGgRE0Us4gxEi20RLA5_BXYhGkuLcz6ZQfUW_uzEdaY9CsjwOIauxPXJtvJ6hzBNfj0WhNt2FoTJaR1uRTntVFyns9bXvtuAQ3ntfFOH5LaeE0pzTKHBYQJRUW2nQ0k11o7604tr321QMtrz8RrE7roi_p4LWyEP5bXpsKoYY28FnSAT8NrMzoc00fwmhJUclPmNSjVNpdT7HBmR0WfcNwNbcKLsDZw7oTdWhRqJ0K5ZKcq7qC-gJ8YERMQFam2AtL73qKaXtnmNp8Pe1w8msvQwhPQAZLxssWSkPIDpJ8veIvNWSwUu5URH278AN_INo2QJd66dyfc9I0v1jHTvk8vj0HDlscoEa23mjhvLc673urRvEXscGQbvLWbroOl-DcKeCQYpRkO7kBAcS5BXbWZxTh8jLWCEH6y3S7fjtNp1x4fZJevl86kLtO-wNA885SktaQ0srlegVchIaiQuW8gaQ-5KpMSFHPgAqWukJKbjVdQ6hsLwPVI_shIv2A8tKHvRJu8-aCfO4s23PqRosSNFXktykZ8dLeHpv2l7QIcG2DxJpehgDkRLtEBohSSFCgrybFBZm9V8YnVih16pD4zvipvFrrc4ojtib7gqoqT0vSVlwjS3k93HVur4lB6O1-7HC4QydX1Bs6kRhO-qztqshw2SFV43Dy1W7rexU6foqr4PqONgcnuL9rpZgri1U63G9LGezjlpoA_TS8J-Fz2oTWsm0-4yoaBIH6_u8st3ziVlXRqS2ji2pet1qu3B8NXWulcyLHAVIlD0Qi_yGpe-4ojoct56IgtVT3DvbaMM7nrk6gt4wdpLfAsSsE0jNYoueqx5IfT2m61fe21tNacgB9Aay8LWKj61sYoSAIerWkiOCe8pbXGCLS01lxa20_7A9nSWs20dhgflzXSWtjRPQ2tHRdkEsz066A1rRmw8ukNRmL5UXvghDeZDqgFI2I2jAH_4AX_yA1XbRz9G9wnf4cbKvOd-0XFTNyi5nU0GQ0fjIvgcpiLWxQPeQnIzf_NI7aVwW8Zi3hmQT_fOPBogZ5ex3vHpvvvm95uvkg-pdAKixQrI7OcYXHezqODuTg63GE4M9bs3lM85mI_3kRNUT9N20w0jbZF6_gkTtvn7fI8ejBtO3DzHstTCEJsS4kSufYDAkQPNjnfZvbb5quYsPKeXzfmMwcvBOAdfENA4kE-vAfNwwyP2JxeilBFj6Cev23pBGqjaMmlJsY7HSY_EsY5KKY05cwcODs1DTyHZJa56jExLUCakrgEOCXhIZ8roG8J3LRSvcnB95mxIij72QQlILwWGdz5bivRIMUhYvMYYkOZol3E1tcirxuCkqux1I-9YSbKg5CUn9MqTKIzlQXhZKNq4-OKpgQkrdmenajshhajvBvajhZkm5YedF1rznRGa0_m4xhSFnJMPqswuXipqEicXR4DEp29L-h2MejVCMNBfxVmZ2gQ6nTNUEwGK5HXj8m935lK_k2bDtPRj4fJfNR7BP-CoaR87CYTulwbPBvQ0qqlVfxWkFzlIiWpWEGsFHQDqhbVrKBLEsp7cvBq_4nXaLTy466ufpIbHxW9wc1XFuQvwmDKtxBVkiyYMC_80bao1LNFRV6jzMteGim4AAkDAVGR3wEhg2PDGsAkpiU4ngN_44W5JRAkrkqwZAOLf0VUW7rgZ1gtvzu3Ljg7vURNej_IrSrgVg4N41Ygrc-bKLcuRG8ye3NZoz2BshTgv_IbnEC5kC-Hxaa1DGhOwG3LgE-oYQLzAJRk_p1V06UqAf8BvibGKqe838JLu-8Ez4_3v9V_jq8S0p48psfdOOOG08jfjx11uVDnl0F93meBacNT_yVgtNbZ-ZaGEkVMbIWwNXr46wVao4fGGj0s9ODtOKpLqRNfkv9ZRg8Ls10N1jWaqAcd3bMYPSx6o9Xh8ACljySUayiZqNO0_37nkZbcQ11r9WenV3iv3WQa4LSrLcCx1UZgQOnwyXSkoe607rrW5B49zIdviGml3qX3unrDh20lPvyGa7q7mzf6-V7Kf-rZ8ONfMHENef_MYfRY5RXlllkI1i7rOkwGR4JKzNDopmqsxMLfI8B8pdi71EjvFqxUivm_v9CW42ba_N_MV57hX4jaAC8GQym_vfHHcjlaHX0lWnLaLNa75NMnw3LVNBUab92QxVVoQzFwd0S2bsi-R0BgV9IoN2SLRE8pr81IpHUb_Q77jSYItG7InsgN2WL0uhPT2sxLWrfRRc6O16ukxqNh73IbLXOthLOBHIrJKP6w_ZqHkEVsaW7udJAfVFuEYw0EIYoH71O-tLAm3yQ-y59sJrPAZv8xzqohXSnkLvHZwdpO6TGAecybqjyYC3CY45VrLLVLYAJtAEK5VahgisFdZrEKnuyz47qo6YwsVvXhefX6rXNYK05OI6dDMVLpiA-KwoMC1Rn-EFbrbO0dqT3-FITVNTsSLA-AQkIUZ5ryPEBgLE1j0_ey_NTWNEUsPzA2TavI29K956CuJptjz4fCQW-3X493vc3k82AoGmdbYVp_aXEwnMklLFsw_G4BDQfDeSIX_dY_teWBFgxbMGwcGC7exqdVfWDY-qe2Obt8PWpZ5978Z_VPvVitXg_BiZ6P8U8NnOHyi78Gl5aacjgYiYji4hwG2PmLXQAl3zNE5HmFdhhphMrzLF3iZPH12HUPWI2-1VzKY5wbzkgZ-PA44JDIrVWCyOo-ZOe3puWOgzmgsoGnHbbocotcQQQa-jA_AgdlHkZk77wdCHacyR4VCNBcgJUj8cXeY5l9HNhH4itKghgITp4EQh_5HJIHXlqaupNT1-PXPvic2j-Mf01S0Pw0pTZt-ZLx1k9cnFI3MHuZtZT63QIaTqlbNuS1GU0zQQWku9kNocIonZnTcSVY2ka0YkZyxVtK_WqBllKfiVJ3ryPO6tsdHzbCH0upL8PXzbzO5Uu_A3waSt3DIAkOUK2DUqkwgpZ1IhxwRe3OgTWrqJZ5eH7hj7l2IMGAdwmUHpm95dNp5VEvM4vDSJ2D44Y_b6XprRFWVUeFa7Fldz-XC2mrFdZCbRfKnYBc0wAZLeOgku1lybq-zEQdsNOFfFeJ-zdvtSzfnEItpOEQUey4xDVaau2TbarcpxappHiDjLwa4MYrgd54BQSfW2zgynbWGIjmc7rR4y543MyPe-nD48s-6Q3PnwVH2bTlTWZal2dxcDyOz2baguN3C2g4OL6uB-v6wPEeF-MtOLbg2ILjVXA8JQOpH-t2_IeC47m_PO7rXN687nq8weD4tiFvDwHH0PU4Lda7cKij-UQ6HEcDG1V_ny7ChD2wiHkCdkQAz5iVe48uCboBOB5JL7WVN7g7_ux3-oL-X-WlvSTIrwnYheEg5prhcu0hdvMoZjLFlFM81hd3XFsbYo65w60D-uhEZUlW5FCn17fCHYgzV3G30VdtkyTW50kxu6jyhwjltstsrJ38ZTUkjKBuXYMcSMtD-Q0h5lyXbON5LmyZ2UnoxwShFIHmxNmLhSuILpeYJ-SuaAfC-ET0lREIiWuRPP13JVLkL_K-KIuU-Z3Uv5PlkaXcVTbVWaStA8wWO-9yNwLttLPb0-2yf_z5_w" title="A shield badge, in the Baipix viewer for websites" loading="lazy"></iframe>
  <figcaption>A drawing with 30 boards, in the viewer for websites, which came a few days after 0.9. Use the arrows to go through the boards, or open it in Baipix to change it.</figcaption>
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

**[Guide layers](/docs/layers/layers-and-groups/#layers).** In a layer's right-click menu. The layer stays on the canvas to draw against, like a ground line or a few notes, but no export includes it.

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
