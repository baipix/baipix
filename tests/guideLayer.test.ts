import { describe, expect, it } from 'vitest';

import { pack } from '../src/engine/color';
import { flatten } from '../src/engine/composite';
import { createDocument, createLayer } from '../src/engine/document';
import { Editor } from '../src/engine/editor';
import { frameSpriteSheet } from '../src/engine/export/frames';
import { exportableLayers, layerSpriteSheet } from '../src/engine/export/layers';
import { renderGeometry, toLayeredSvg } from '../src/engine/export/svg';
import { deserializeDocument, serializeDocument } from '../src/storage/fileFormat';

const RED = pack(255, 0, 0);
const BLUE = pack(0, 0, 255);

/**
 * The editor with a sprite layer and a guide layer over it, the way a user would set it up: a
 * ground-line guide above the walk-cycle sprite it keeps straight.
 */
function editor() {
  const e = new Editor();
  e.newFile(2, 1, 'Walk');
  e.addLayer();
  const doc = e.getState().doc;
  doc.layers[0].name = 'Sprite';
  doc.layers[0].pixels[0] = RED;
  doc.layers[1].name = 'Ground line';
  doc.layers[1].pixels[1] = BLUE;
  e.setLayerGuide(1, true);
  return e;
}

/** The same layers on a raw document, for the flatten and round-trip tests. */
function guideDoc() {
  const doc = createDocument('t', 2, 1);
  doc.layers[0].name = 'Sprite';
  doc.layers[0].pixels[0] = RED;
  const guide = createLayer('Ground line', doc.width, doc.height);
  guide.pixels[1] = BLUE;
  guide.guide = true;
  doc.layers.push(guide);
  doc.layerCounter = 2;
  return { doc, guide };
}

describe('guide layers', () => {
  it('stay on the canvas: flatten without skipGuides keeps them', () => {
    const { doc } = guideDoc();
    const out = flatten(doc, { includeBackground: false });
    expect(out[0]).toBe(RED);
    expect(out[1]).toBe(BLUE);
  });

  it('are left out of the merged export (skipGuides)', () => {
    const { doc } = guideDoc();
    const out = flatten(doc, { includeBackground: false, skipGuides: true });
    expect(out[0]).toBe(RED);
    expect(out[1]).toBe(0);
  });

  it('still export on their own through onlyLayer', () => {
    const { doc, guide } = guideDoc();
    const out = flatten(doc, { onlyLayer: guide, skipGuides: true });
    expect(out[1]).toBe(BLUE);
  });

  it('are left out of the frame sheet export', () => {
    const e = editor();
    e.addFrame();
    const sheet = frameSpriteSheet(e.getState().doc);
    for (let i = 0; i < sheet.pixels.length; i++) {
      expect(sheet.pixels[i]).not.toBe(BLUE);
    }
    expect(sheet.pixels[0]).toBe(RED);
  });

  it('are not exportable layers, so the layers sheet skips them', () => {
    const { doc, guide } = guideDoc();
    const layers = exportableLayers(doc);
    expect(layers).toEqual([doc.layers[0]]);
    expect(layers).not.toContain(guide);

    const sheet = layerSpriteSheet(doc);
    expect(sheet.layers).toEqual([doc.layers[0]]);
    expect([...sheet.pixels]).not.toContain(BLUE);
  });

  it('are left out of the layered SVG', () => {
    const { doc } = guideDoc();
    const svg = toLayeredSvg(doc, renderGeometry(2, 1, 10, 0));
    expect(svg).toContain('data-name="Sprite"');
    expect(svg).not.toContain('data-name="Ground line"');
  });

  it('survive a save and load round trip', () => {
    const { doc } = guideDoc();
    const back = deserializeDocument(JSON.parse(JSON.stringify(serializeDocument(doc))));
    expect(back.layers[0].guide).toBeUndefined();
    expect(back.layers[1].guide).toBe(true);
  });

  it('toggle through the editor, with history', () => {
    const e = editor();
    expect(e.getState().doc.layers[1].guide).toBe(true);
    e.setLayerGuide(1, false);
    expect(e.getState().doc.layers[1].guide).toBeUndefined();
    e.undo();
    expect(e.getState().doc.layers[1].guide).toBe(true);
  });

  describe('never merge into anything', () => {
    /**
     * A guide under two normal layers, the shape the merge paths are tested against: a ground-line
     * guide (blue, left), a sprite over it and a top layer, on a 3-pixel row.
     */
    function stack() {
      const e = new Editor();
      e.newFile(3, 1, 'Doc');
      const doc = e.getState().doc;
      doc.layers[0].name = 'Ground line';
      doc.layers[0].pixels[0] = BLUE;
      e.setLayerGuide(0, true);
      e.addLayer();
      doc.layers[1].name = 'Sprite';
      doc.layers[1].pixels[1] = RED;
      e.addLayer();
      doc.layers[2].name = 'Top';
      doc.layers[2].pixels[2] = RED;
      return e;
    }

    it('are not offered merge-down when either layer is a guide', () => {
      const e = stack();
      e.setActiveLayer(1); // Sprite, onto the guide below
      expect(e.canMergeDown()).toBe(false);
      e.mergeDown();
      expect(e.getState().doc.layers.map((l) => l.name)).toEqual(['Ground line', 'Sprite', 'Top']);

      e.setLayerGuide(2, true);
      e.setActiveLayer(2); // a guide onto a normal layer
      expect(e.canMergeDown()).toBe(false);
      e.mergeDown();
      expect(e.getState().doc.layers.map((l) => l.name)).toEqual(['Ground line', 'Sprite', 'Top']);

      e.setLayerGuide(2, false);
      expect(e.canMergeDown()).toBe(true); // two normal layers still merge
      e.mergeDown();
      expect(e.getState().doc.layers.map((l) => l.name)).toEqual(['Ground line', 'Sprite']);
    });

    it('are skipped by Merge selected, and stay as they are', () => {
      const e = stack();
      e.selectLayer(0, 'single');
      e.selectLayer(1, 'toggle');
      e.selectLayer(2, 'toggle');
      e.mergeLayers();
      const { layers } = e.getState().doc;
      expect(layers.map((l) => l.name)).toEqual(['Ground line', 'Sprite']);
      expect(layers[0].guide).toBe(true);
      expect([...layers[0].pixels]).toEqual([BLUE, 0, 0]); // untouched, and not baked in below
      expect([...layers[1].pixels]).toEqual([0, RED, RED]); // Sprite and Top only
      e.undo();
      expect(e.getState().doc.layers.map((l) => l.name)).toEqual(['Ground line', 'Sprite', 'Top']);
    });

    it('are left as they are by Flatten image, which flattens everything else', () => {
      const e = stack();
      e.setLayerVisible(1, false); // a hidden layer is still dropped by the flatten
      e.flattenImage();
      const { layers, activeLayer } = e.getState().doc;
      expect(layers.map((l) => l.name)).toEqual(['Ground line', 'Top']);
      expect(activeLayer).toBe(1);
      expect(layers[0].guide).toBe(true);
      expect(layers[0].visible).toBe(true);
      expect([...layers[0].pixels]).toEqual([BLUE, 0, 0]); // the guide, as it was
      expect([...layers[1].pixels]).toEqual([0, 0, RED]); // the shown Top only
      e.undo();
      expect(e.getState().doc.layers.map((l) => l.name)).toEqual(['Ground line', 'Sprite', 'Top']);
    });

    it('stay under the flattened image when they were under it, and over when over', () => {
      const e = new Editor();
      e.newFile(2, 1, 'Doc');
      const doc = e.getState().doc;
      doc.layers[0].name = 'Under';
      doc.layers[0].pixels[0] = BLUE;
      e.setLayerGuide(0, true);
      e.addLayer();
      doc.layers[1].name = 'Sprite';
      doc.layers[1].pixels[1] = RED;
      e.addLayer();
      doc.layers[2].name = 'Over';
      doc.layers[2].pixels[0] = BLUE;
      e.setLayerGuide(2, true);
      e.flattenImage();
      const { layers } = e.getState().doc;
      expect(layers.map((l) => l.name)).toEqual(['Under', 'Sprite', 'Over']);
      expect([...layers[1].pixels]).toEqual([0, RED]); // neither guide baked in
    });

    it('are skipped by Merge visible, which still merges the rest', () => {
      const e = stack();
      e.mergeVisible();
      const { layers, activeLayer } = e.getState().doc;
      expect(layers.map((l) => l.name)).toEqual(['Ground line', 'Sprite']);
      expect(activeLayer).toBe(1);
      expect([...layers[0].pixels]).toEqual([BLUE, 0, 0]);
      expect([...layers[1].pixels]).toEqual([0, RED, RED]);
    });

    it('are skipped by Merge group, which still merges the rest', () => {
      const e = stack();
      e.selectLayer(1, 'single');
      e.selectLayer(2, 'toggle');
      e.groupSelection();
      e.mergeGroup(e.getState().selectedGroup!);
      const { layers, activeLayer } = e.getState().doc;
      expect(layers.map((l) => l.name)).toEqual(['Ground line', 'Group 1']);
      expect(activeLayer).toBe(1);
      expect([...layers[1].pixels]).toEqual([0, RED, RED]); // Sprite and Top only, no guide baked in
      expect(e.getState().doc.groups).toBeUndefined(); // the group is gone, it held nothing else
      e.undo();
      expect(e.getState().doc.layers.map((l) => l.name)).toEqual(['Ground line', 'Sprite', 'Top']);
    });

    it('stay in the group through Merge group, under and over the merged image', () => {
      const e = new Editor();
      e.newFile(3, 1, 'Doc');
      const doc = e.getState().doc;
      doc.layers[0].name = 'Under line';
      doc.layers[0].pixels[0] = BLUE;
      e.setLayerGuide(0, true);
      e.addLayer();
      doc.layers[1].name = 'Sprite';
      doc.layers[1].pixels[1] = RED;
      e.addLayer();
      doc.layers[2].name = 'Over line';
      doc.layers[2].pixels[2] = BLUE;
      e.setLayerGuide(2, true);
      e.selectLayer(0, 'single');
      e.selectLayer(1, 'toggle');
      e.selectLayer(2, 'toggle');
      e.groupSelection();
      e.mergeGroup(e.getState().selectedGroup!);
      const { layers } = e.getState().doc;
      // The merged image takes the group's lowest layer's place; the guides keep theirs, in the group.
      expect(layers.map((l) => l.name)).toEqual(['Group 1', 'Under line', 'Over line']);
      expect([...layers[0].pixels]).toEqual([0, RED, 0]); // the sprite only
      expect(e.getState().doc.groups).toHaveLength(1);
      const groupId = e.getState().doc.groups![0].id;
      expect(layers[1].group).toBe(groupId);
      expect(layers[2].group).toBe(groupId);
      expect(layers[1].guide).toBe(true);
      expect(layers[2].guide).toBe(true);
      e.undo();
      expect(e.getState().doc.layers.map((l) => l.name)).toEqual(['Under line', 'Sprite', 'Over line']);
    });

    it('leave a guides-only group untouched by Merge group', () => {
      const e = stack();
      e.setLayerGuide(2, true); // Top joins Ground line as a guide
      e.selectLayer(0, 'single');
      e.selectLayer(2, 'toggle');
      e.groupSelection(); // the guides pull together above the sprite
      e.mergeGroup(e.getState().selectedGroup!);
      const { layers } = e.getState().doc;
      expect(layers.map((l) => l.name)).toEqual(['Sprite', 'Ground line', 'Top']);
      expect([...layers[0].pixels]).toEqual([0, RED, 0]); // never touched
      const groupId = e.getState().doc.groups![0].id;
      expect(layers[1].group).toBe(groupId);
      expect(layers[2].group).toBe(groupId);
    });

    it('are not offered Merge group when the group holds only guides', () => {
      const e = stack();
      e.setLayerGuide(2, true); // Top joins Ground line as a guide
      e.selectLayer(0, 'single');
      e.selectLayer(2, 'toggle');
      e.groupSelection(); // the guides pull together above the sprite
      expect(e.canMergeGroup(e.getState().selectedGroup!)).toBe(false); // the menu greys it out
      e.undo();
      e.selectLayer(0, 'single');
      e.selectLayer(1, 'toggle');
      e.selectLayer(2, 'toggle');
      e.groupSelection();
      expect(e.canMergeGroup(e.getState().selectedGroup!)).toBe(true); // a mixed group still merges
    });
  });
});
