import type { APIRoute } from 'astro';
import pkg from '../../../package.json';
import { posts } from '../blog';
import { APP_URL, BLUESKY_URL, REPO_URL, YOUTUBE_URL } from '../links';

/**
 * A short summary of Baipix for AI assistants and the search tools behind them (llmstxt.org):
 * what it is, what it does, and where to read more. Plain Markdown, kept to facts.
 */
export const GET: APIRoute = ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const url = (path: string) => new URL(`${base}${path}`, site).href;
  const text = `# Baipix

> Baipix is a free, open source pixel art editor that runs in the browser, with the interface of a modern design tool (layers, components, a command palette), animation and isometric drawing. No account and no install: drawings are saved in the browser, and it works offline once opened. It exports clean SVG that pastes straight into Figma or Illustrator, PNG, animated GIF, sprite sheets, Aseprite files, tilesets and code. Current version: ${pkg.version}. License: MIT.

Baipix is made for pixel artists, game developers and designers who want pixel art in their projects.

## What it does

- Drawing: a pixel-perfect pencil with a stabilizer, eraser, lasso fill, spray, stamps (grass, leaves, clouds, stones), paint bucket, gradients in palette colors with dithering (checkerboard, Bayer and more), shapes (line, rectangle, rounded rectangle, ellipse, triangle, star, heart), selections (rectangle, lasso, magic wand).
- Colors: each file keeps its own palette (presets like PICO-8, Game Boy, Sweetie 16, Endesga 32, or the drawing's own colors), shade and lighten along palette ramps, remap a drawing to another palette, .hex and .gpl palette files, any Lospec palette.
- Rework without new colors: liquify, jumble, blur that stays within the palette.
- Isometric: a 2:1 isometric grid, and boxes, cylinders, pyramids, stairs and ramps drawn in one drag, already shaded, with bevels and a color per face.
- Animation: a timeline of frames under the canvas, a duration for each, onion skin, playback, and Lottie export.
- Light: a light per board to shade by, that drop shadows can follow.
- Layers like a design tool: groups, blend modes, effects (outline, shadow, glow), components and instances, several boards (artboards) in one file.
- Symmetry, rulers and guides, seamless tile preview, a reference image to trace over.
- Import: PNG, JPG, GIF and WebP images, with the real pixels of upscaled pixel art recovered; animated GIFs and sprite sheets as animations; Aseprite files (.ase, .aseprite) with their layers, frames and palette.
- Export: PNG from 1× to 32×, animated GIF, PNG sequences, sprite sheets of the frames or the layers with TexturePacker JSON, SVG (one path per color, layers kept), copy as SVG for Figma, Aseprite (.aseprite, every frame and its duration), tilesets for Godot and Tiled, every board at once, and code: a React component, CSS, JSON or ASCII.
- Offline, on touch screens and with a pen: it can be installed as an app from the browser, has a layout for phones and tablets, a stylus mode where the pen draws and fingers move the canvas, pen pressure, and touch gestures (long press to pick a color, two-finger tap to undo, three-finger tap to redo).
- In English, French, Ukrainian, Spanish, Japanese, Italian, Korean, Brazilian Portuguese, Simplified Chinese, German and Persian.
- Privacy: drawings never leave the browser. Page views are counted without cookies.

## Links

- [Open the editor](${new URL(APP_URL, site).href}): free, in the browser.
- [Home page](${url('')}): features, screenshots and a gallery of drawings made with Baipix.
- [Draw](${url('draw/')}): every tool explained, with the key that picks it.
- [Docs](${url('docs/')}): how to use Baipix, from the interface and files to every shortcut.
- [Agent guide](${url('agent.md')}): how an agent makes variations of an artist's drawing in Baipix (colorways, another palette, states), with the editor's own tools, through its JavaScript API.
- [Pixel art to SVG](${url('pixel-art-to-svg/')}): how Baipix turns pixel art into clean vector, with a measured example.
- [Pixel art to CSS](${url('pixel-art-to-css/')}): a pixel art animation as plain CSS, frames in an inline SVG and each frame's duration, no JavaScript.
- [Pixel art for Figma](${url('pixel-art-for-figma/')}): drawing pixel art in Baipix and pasting it into Figma as vector.
- [Isometric pixel art](${url('isometric-pixel-art/')}): the isometric grid and volume tools, how to start a scene, and tips.
- [Pixel art animation](${url('pixel-art-animation/')}): the timeline, frame durations, onion skin, playback, and GIF, sprite sheet, PNG sequence or Aseprite export.
- [A Piskel alternative](${url('piskel-alternative/')}): Baipix next to Piskel, line by line, what each does well, and how to bring a sprite over.
- [A free Aseprite alternative](${url('aseprite-alternative/')}): Baipix next to Aseprite, line by line, what each does well, and how to go back and forth with .aseprite files.
- [A free Pixilart alternative](${url('pixilart-alternative/')}): Baipix next to Pixilart, line by line, what each does well, and how to bring your drawings over.
- [A Pixelorama alternative](${url('pixelorama-alternative/')}): Baipix next to Pixelorama, line by line, what each does well, and how to move a drawing between them.
- [A Lospec Pixel Editor alternative](${url('lospec-pixel-editor-alternative/')}): Baipix next to the Lospec Pixel Editor, line by line, what it does well, and how to keep using Lospec palettes.
- [Pixel art on an iPad](${url('pixel-art-on-ipad/')}): Baipix in Safari on an iPad with the Apple Pencil, next to Pixaki and Resprite, line by line, what each does well, and how to bring a drawing over.
${posts.length ? `- [Blog](${url('blog/')}): news and tutorials, the newest first.\n` : ''}- [Source code on GitHub](${REPO_URL}): README, how to run it locally, how to contribute.
- [Release notes](${url('changelog/')}): what each version of the editor brought, newest first.
- [Roadmap](${url('roadmap/')}): what's being worked on now, what comes next, and the road to 1.0.
- [Bluesky](${BLUESKY_URL}) and [YouTube](${YOUTUBE_URL}): news and videos.
`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
