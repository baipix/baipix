# Baipix

**A free online pixel art editor, with the interface of a modern design tool.** Open source, runs in the browser, no account needed, and exports clean SVG you can paste straight into Figma.

**[Open the editor](https://baipix.app/app/)** · [Website](https://baipix.app) · [Docs](https://baipix.app/docs/) · [Release notes](https://baipix.app/changelog/) · [Roadmap](https://baipix.app/roadmap/) · [Watch the video](https://youtu.be/Or_5nmTCQO0) · [Bluesky](https://bsky.app/profile/baipix.app)

![Baipix](docs/screenshot.png)

The sky above is [`docs/sunset.baipix`](docs/sunset.baipix): open it in Baipix (Open a .baipix file, or drop it on the canvas) to explore its layers.

## Baipix in 30 seconds

[![Baipix in 30 seconds, on YouTube](docs/video.png)](https://youtu.be/Or_5nmTCQO0)

## Pixel art that leaves as clean vector

Every color becomes a single SVG path, with neighboring pixels merged: light files, no seams between pixels, and one click to recolor in your design tool. Layers and groups stay apart, named as in Baipix. **Copy as SVG** and paste straight into Figma or Illustrator, pixel gap included.

## Features

- **Drawing tools:** pencil with pixel-perfect mode and a stabilizer, eraser, lasso fill, spray, paint bucket (contiguous or global), a gradient tool (linear, radial, angular, diamond) in palette colors with dithering, eyedropper.
- **Selections:** rectangle, lasso and magic wand; Shift adds, Alt takes away, and every tool keeps to the selected pixels.
- **Shapes:** line, rectangle, rounded rectangle, ellipse, triangle, star and heart, outlined or filled.
- **Palette-aware tools:** shade and lighten pick the next darker or lighter palette color in OKLab; blur can snap its result back to the palette; liquify and jumble rework a drawing without adding colors.
- **Palettes:** each file keeps its own: a preset (Sweetie 16, PICO-8, Endesga 32, Game Boy…), or the colors of the drawing, kept up to date as you draw. Keep your own palettes to use in every file, paste any Lospec palette, or generate hue-shifted ramps.
- **Isometric:** a 2:1 grid and volumes in one drag, already shaded: box (bevels, light edge, inner edges), cylinder upright or lying, pyramid, stairs and ramps, with a color per face if you like. Shapes lie on the ground or stand on a wall, a selection extrudes into a volume or goes onto a face, the tile preview staggers like isometric tiles, and a drawing exports as a tileset.
- **Boards:** several boards in one file, side by side like frames in a design tool, each with its own size, layers and undo history. Duplicate, align and arrange them, keep layers outside them, export them all at once.
- **Layers like a design tool:** groups four levels deep, blend modes, handles to resize and rotate, layers you copy from one file to another.
- **Components:** draw a sprite once, place instances of it anywhere, and they follow when you draw on it. Repeat one in a grid.
- **Layer effects:** outline, drop shadow and glow, drawn from the layer without changing its pixels.
- **Light:** a light per board, set by dragging a lamp around a sphere, to shade by; drop shadows can follow it.
- **Animation:** a timeline of frames under the canvas, a duration for each, onion skin, playback with Enter or Space, frames to copy, paste, reverse or empty, and export as animated GIF, Animated SVG or Lottie.
- **Symmetry** around axes you can drag anywhere, **tile preview** for seamless textures, rulers and guides, a reference image to trace over.
- **Rendering for design work:** choose the exported pixel size and a gap between pixels (LED / dot-matrix look), previewed live on the canvas.
- **Export:** PNG, animated GIF, animated GIF, PNG sequences, clean SVG (a group per layer, one path per color, merged runs), **copy as SVG to paste straight into Figma or Illustrator**, `.aseprite` files with every frame to keep working in Aseprite, sprite sheets of the frames or the layers with their JSON for game engines, tilesets, every board at once as a .zip, `.baipix` project files, Lospec `.hex` palettes.
- **Import:** images (PNG, JPG, GIF, WebP), with the real pixels of upscaled pixel art recovered; animated GIFs and sprite sheets as animations; Aseprite files with their layers, frames and palette.
- **Local-first:** everything is saved in your browser (IndexedDB), each board's last 50 undo steps included. Nothing is sent anywhere. It works offline once opened, and installs as an app.
- **Touch and pens:** a layout made for phones and tablets; with a pen, the pen draws and fingers pan and zoom, and pressure sets the brush size. A long press picks a color, a two-finger tap undoes and a three-finger tap redoes.
- English, French, Ukrainian, Spanish, Japanese, Italian, Korean, Brazilian Portuguese, Simplified Chinese, German and Persian, opening in your browser's language; light and dark themes. Missing yours? [Add it](CONTRIBUTING.md#adding-a-language).

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script                 | What it does                                            |
| ---------------------- | ------------------------------------------------------- |
| `npm run dev`          | Development server with hot reload                      |
| `npm test`             | Unit tests (Vitest)                                     |
| `npm run typecheck`    | TypeScript checks                                       |
| `npm run lint`         | ESLint                                                  |
| `npm run build`        | Production build in `dist/`                             |
| `npm run build:single` | One self-contained `dist/index.html`, handy for sharing |
| `npm run verify`       | All the CI checks except E2E, in one command            |

## Architecture

Baipix is split in two: a pure **engine** that knows nothing about the DOM, and a **React UI** on top of it.

```
src/
├── engine/        Pure TypeScript, fully unit-tested, no DOM
│   ├── editor.ts      State, commands, history, notifications (the only entry point for the UI)
│   ├── document.ts    Documents and layers
│   ├── tools/         One file per tool
│   ├── raster.ts      Lines, ellipses, flood fill, symmetry, pixel-perfect
│   ├── palette.ts     Presets, OKLab shading, ramps
│   ├── composite.ts   Layer blending
│   └── export/svg.ts  SVG export
├── storage/       .baipix file format, IndexedDB, StorageAdapter interface
├── io/            Browser I/O: downloads, PNG, GIF, zip, clipboard, image import
├── i18n/          en.ts (source) and a dictionary per language
└── ui/            React components, panels, dialogs, canvas renderer
```

More details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Privacy

Drawings are saved in your browser and never uploaded. baipix.app counts page views with [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/), which uses no cookies and doesn't track you across sites. Nothing about your drawings or what you do in the editor is sent. To not be counted at all, open any page once with `?notrack` (for example [baipix.app/?notrack](https://baipix.app/?notrack)): your browser stops sending page views, on the site and in the editor, until you open one with `?track`. A local copy (`npm run dev` or `npm run build:single`) sends nothing at all.

## Contributing

Contributions are welcome, from bug reports to new tools. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started: adding a tool or a language is a good first contribution. The [design system](https://baipix.app/app/design.html) shows the colors, components and icons to use, and the logo to download ([DESIGN.md](DESIGN.md) sums it up).

If you like Baipix, a ⭐ on [GitHub](https://github.com/baipix/baipix) helps other people find it.

## License

[MIT](LICENSE)

Icons from [Lucide](https://lucide.dev) (ISC). The pixel cursors in the website's animations are from [Pixelarticons](https://pixelarticons.com) (MIT).
