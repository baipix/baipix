import { describe, expect, it } from 'vitest';

import { pack, toHex } from '../src/engine/color';
import { createDocument, createLayer } from '../src/engine/document';
import { animatedSvgOf } from '../src/engine/export/animatedSvg';
import { MAX_EXPORT_SIZE } from '../src/engine/export/svg';
import { addFrame, DURATION, MAX_FRAMES } from '../src/engine/frames';

const RED = pack(255, 0, 0);
const BLUE = pack(0, 0, 255);
const GREEN = pack(0, 255, 0);
const YELLOW = pack(255, 255, 0);
const BACKGROUND = pack(20, 30, 40);

describe('animatedSvgOf', () => {
  it('returns a static crisp SVG without animation style for a single frame', () => {
    const doc = createDocument('Single', 2, 1, 'art');
    doc.render.pixelSize = 4;
    doc.layers[0].pixels.set([RED, RED]);

    const svg = animatedSvgOf(doc);

    expect(svg).toContain('width="8" height="4" viewBox="0 0 8 4" shape-rendering="crispEdges"');
    expect(svg).toContain(`<path fill="${toHex(RED)}" d="M0 0h8v4h-8z"/>`);
    expect(svg).not.toContain('<style>');
    expect(svg).not.toContain('@keyframes');
  });

  it('builds one group per frame and CSS keyframes respecting each frame duration', () => {
    const doc = createDocument('Anim', 2, 1, 'art');
    doc.render.pixelSize = 2;
    doc.layers[0].pixels.set([RED, 0]);
    const activeBefore = doc.activeFrame;

    addFrame(doc, 0);
    doc.layers[0].pixels.set([0, BLUE]);

    addFrame(doc, 1);
    doc.layers[0].pixels.set([GREEN, GREEN]);

    doc.frames![0].duration = 100;
    doc.frames![1].duration = 300;
    doc.frames![2].duration = 100;
    const activeAfterAdding = doc.activeFrame;

    const svg = animatedSvgOf(doc);

    expect(svg).toContain('<style><![CDATA[');
    expect(svg).toContain('animation-duration: 0.5s;');
    expect(svg).toContain('animation-timing-function: steps(1, end);');
    expect(svg).toContain('animation-iteration-count: infinite;');
    expect(svg).toContain('.f0 { opacity: 1; }');
    expect(svg).toContain('@keyframes k0 { 0% { opacity: 1; } 20% { opacity: 0; } 100% { opacity: 0; } }');
    expect(svg).toContain(
      '@keyframes k1 { 0% { opacity: 0; } 20% { opacity: 1; } 80% { opacity: 0; } 100% { opacity: 0; } }',
    );
    expect(svg).toContain('@keyframes k2 { 0% { opacity: 0; } 80% { opacity: 1; } 100% { opacity: 1; } }');
    expect(svg).toContain('@media (prefers-reduced-motion: reduce) { .f { animation: none; } }');
    expect(svg).toContain('<g class="f f0">');
    expect(svg).toContain('<g class="f f1">');
    expect(svg).toContain('<g class="f f2">');
    expect(doc.activeFrame).toBe(activeAfterAdding);
    expect(activeBefore).toBeUndefined();
  });

  it('preserves the duration of the shortest frames at the maximum frame count', () => {
    const doc = createDocument('Maximum frames', 1, 1, 'art');
    doc.render.pixelSize = 1;
    doc.layers[0].pixels[0] = RED;

    for (let frame = 1; frame < MAX_FRAMES; frame++) {
      addFrame(doc, frame - 1);
    }

    doc.frames!.forEach((frame, index, frames) => {
      frame.duration = index === 0 || index === frames.length - 1 ? DURATION.min : DURATION.max;
    });

    const svg = animatedSvgOf(doc);

    expect(svg).toContain(
      '@keyframes k0 { 0% { opacity: 1; } 0.0001% { opacity: 0; } 100% { opacity: 0; } }',
    );
    expect(svg).toContain(
      '@keyframes k998 { 0% { opacity: 0; } 99.9999% { opacity: 1; } 100% { opacity: 1; } }',
    );
  });

  it('keeps the background as one root rect and omits matching background pixels from frames', () => {
    const doc = createDocument('BG', 2, 1, 'art');
    doc.render.pixelSize = 1;
    doc.render.gap = 1;
    doc.background = BACKGROUND;
    doc.backgroundVisible = true;
    doc.layers[0].pixels.set([RED, 0]);

    addFrame(doc, 0);
    doc.layers[0].pixels.set([0, BLUE]);

    const svg = animatedSvgOf(doc, { includeBackground: true });
    const bgHex = toHex(BACKGROUND);

    expect(svg).toContain(`<rect width="3" height="1" fill="${bgHex}"/>`);
    expect(svg).not.toContain(`<path fill="${bgHex}"`);
    expect(svg).toContain(`<path fill="${toHex(RED)}" d="M0 0h1v1h-1z"/>`);
    expect(svg).toContain(`<path fill="${toHex(BLUE)}" d="M2 0h1v1h-1z"/>`);
  });

  it('exports only the requested layer across all frames and ignores background', () => {
    const doc = createDocument('Only layer', 1, 1, 'bottom');
    const top = createLayer('top', 1, 1);

    doc.render.pixelSize = 1;
    doc.background = BACKGROUND;
    doc.backgroundVisible = true;
    doc.layers[0].pixels[0] = RED;
    top.pixels[0] = BLUE;
    doc.layers.push(top);

    addFrame(doc, 0);
    doc.layers[0].pixels[0] = YELLOW;
    doc.layers[1].pixels[0] = GREEN;

    const svg = animatedSvgOf(doc, { onlyLayer: doc.layers[1], includeBackground: true });

    expect(svg).not.toContain('<rect');
    expect(svg).toContain(toHex(BLUE));
    expect(svg).toContain(toHex(GREEN));
    expect(svg).not.toContain(toHex(RED));
    expect(svg).not.toContain(toHex(YELLOW));
  });

  it('skips guide layers when exporting the full board', () => {
    const doc = createDocument('Guides', 2, 1, 'art');
    const guide = createLayer('guide', 2, 1);

    doc.render.pixelSize = 1;
    doc.layers[0].pixels.set([RED, 0]);
    guide.guide = true;
    guide.pixels.set([0, BLUE]);
    doc.layers.push(guide);

    const svg = animatedSvgOf(doc);

    expect(svg).toContain(toHex(RED));
    expect(svg).not.toContain(toHex(BLUE));
  });

  it('handles empty frames cleanly', () => {
    const doc = createDocument('Empty frame', 1, 1, 'art');
    doc.render.pixelSize = 1;
    doc.layers[0].pixels[0] = RED;

    addFrame(doc, 0);
    doc.layers[0].pixels[0] = 0;

    const svg = animatedSvgOf(doc);

    expect(svg).toContain('<g class="f f0">');
    expect(svg).toContain('<g class="f f1"/>');
  });

  it('shrinks pixel size to stay within MAX_EXPORT_SIZE', () => {
    const doc = createDocument('Large', 1024, 1, 'art');
    doc.render.pixelSize = 32;
    doc.layers[0].pixels[0] = RED;

    const svg = animatedSvgOf(doc);

    expect(svg).toContain(`width="${MAX_EXPORT_SIZE}"`);
  });
});
