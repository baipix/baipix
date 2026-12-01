import { describe, expect, it } from 'vitest';
import { pack } from '../src/engine/color';
import { Editor } from '../src/engine/editor';
import { PaletteIndex } from '../src/engine/palette';

const BLACK = pack(0, 0, 0);
const DARK = pack(64, 64, 64);
const MID = pack(128, 128, 128);
const LIGHT = pack(192, 192, 192);
const WHITE = pack(255, 255, 255);
const RED = pack(220, 40, 40);

describe('mix', () => {
  const ramp = new PaletteIndex([BLACK, DARK, MID, LIGHT, WHITE, RED]);

  it('lands on the palette color closest to the mix', () => {
    expect(ramp.mix(BLACK, WHITE, 0.5)).toBe(MID);
    expect(ramp.mix(BLACK, WHITE, 0.25)).toBe(DARK);
  });

  it('always moves a step, even when the mix is closest to where it started', () => {
    expect(ramp.mix(BLACK, WHITE, 0.05)).toBe(DARK);
    expect(ramp.mix(DARK, WHITE, 0.05)).toBe(MID);
  });

  it('stays put once there, and never goes off the way', () => {
    expect(ramp.mix(WHITE, WHITE, 0.5)).toBe(WHITE);
    expect(ramp.mix(BLACK, WHITE, 0.5)).not.toBe(RED);
  });

  it('a pencil stroke in Mix mixes each pixel once, and a new stroke goes further', () => {
    const e = new Editor();
    e.newFile(4, 1);
    const st = e.getState();
    // The palette of the test: a gray ramp.
    e.setPaletteColors([BLACK, DARK, MID, LIGHT, WHITE]);
    st.doc.layers[0].pixels.fill(BLACK);
    e.setTool('pencil');
    e.setOption('mix', true);
    e.setOption('mixStrength', 30);
    e.setColor('primary', WHITE);
    const stroke = () => {
      e.beginStroke({ x: 0, y: 0 }, false, { shift: false });
      e.moveStroke({ x: 3, y: 0 }, { shift: false });
      e.moveStroke({ x: 0, y: 0 }, { shift: false });
      e.endStroke();
    };
    stroke();
    const first = [...e.getState().doc.layers[0].pixels];
    expect(new Set(first).size).toBe(1);
    expect(first[0]).not.toBe(BLACK);
    stroke();
    expect(e.getState().doc.layers[0].pixels[0]).not.toBe(first[0]);
  });
});
