import { describe, expect, it } from 'vitest';
import { pack } from '../src/engine/color';
import type { Layer } from '../src/engine/document';
import { Editor } from '../src/engine/editor';
import { fileFromJson, fileToJson } from '../src/storage/fileFormat';
import { fromStored, toStored } from '../src/storage/workspace';

const RED = pack(255, 0, 0);

/** An editor holding only a file named Icons, of two boards. */
function twoBoards() {
  const e = new Editor();
  const starter = e.getState().activeId;
  e.newFile(16, 16, 'Icons');
  e.discardFile(starter);
  e.getState().doc.layers[0].pixels[0] = RED;
  e.addBoard(24, 0, 8, 8, 'Small');
  return e;
}

describe('boards', () => {
  it('preserves undo and redo steps while a board is locked', () => {
    const e = twoBoards();
    const id = e.getState().doc.id;
    e.setTool('pencil');
    e.setColor('primary', RED);
    for (const x of [0, 1]) {
      e.beginStroke({ x, y: 0 }, false, { shift: false });
      e.endStroke();
    }
    const pixels = () => [...e.getState().doc.layers[0].pixels.slice(0, 2)];
    e.setBoardLocked(id, true);
    expect(e.getState().canUndo).toBe(false);
    e.undo();
    e.undo();
    expect(pixels()).toEqual([RED, RED]);
    expect(e.getState().doc.board?.locked).toBe(true);

    e.setBoardLocked(id, false);
    e.undo();
    expect(pixels()).toEqual([RED, 0]);
    e.setBoardLocked(id, true);
    expect(e.getState().canRedo).toBe(false);
    e.redo();
    e.redo();
    expect(pixels()).toEqual([RED, 0]);
    e.setBoardLocked(id, false);
    e.redo();
    expect(pixels()).toEqual([RED, RED]);
    e.undo();
    e.undo();
    expect(pixels()).toEqual([0, 0]);
  });

  it('holds board move history when an affected board is locked, even from another board', () => {
    const e = twoBoards();
    const [first, second] = e.getState().boards;
    e.beginBoardMove();
    e.moveBoard(second.id, 40, 8);
    e.endBoardMove();
    e.switchBoard(first.id);
    e.setBoardLocked(second.id, true);
    e.undo();
    expect(e.getState().boards[1]).toMatchObject({ x: 40, y: 8, locked: true });
    e.setBoardLocked(second.id, false);
    e.undo();
    expect(e.getState().boards[1]).toMatchObject({ x: 24, y: 0 });
    e.setBoardLocked(second.id, true);
    e.redo();
    expect(e.getState().boards[1]).toMatchObject({ x: 24, y: 0, locked: true });
    e.setBoardLocked(second.id, false);
    e.redo();
    expect(e.getState().boards[1]).toMatchObject({ x: 40, y: 8 });
  });

  it('keeps both sides of a layer transfer intact until both boards are unlocked', () => {
    const e = twoBoards();
    const [first, second] = e.getState().boards;
    e.switchBoard(first.id);
    const layer = e.getState().doc.layers[0].id;
    expect(e.moveLayerToBoard(layer, second.id)).toBe(true);
    const layers = () => e.fileBoards().map((d) => d.layers.map((l) => l.id));
    const moved = layers();
    e.setBoardLocked(first.id, true);
    e.undo();
    expect(layers()).toEqual(moved);
    expect(e.getState().doc.id).toBe(second.id);
    e.setBoardLocked(first.id, false);
    e.undo();
    const restored = layers();
    expect(restored[0]).toContain(layer);
    expect(restored[1]).not.toContain(layer);
    e.setBoardLocked(second.id, true);
    e.redo();
    expect(layers()).toEqual(restored);
    expect(e.getState().doc.id).toBe(first.id);
    e.setBoardLocked(second.id, false);
    e.redo();
    expect(layers()).toEqual(moved);
  });

  it('does not consume a board deletion redo while the restored board is locked', () => {
    const e = twoBoards();
    const [first, second] = e.getState().boards;
    e.deleteBoard(second.id);
    e.undo();
    e.switchBoard(first.id);
    e.setBoardLocked(second.id, true);
    e.redo();
    expect(e.getState().boards).toHaveLength(2);
    e.setBoardLocked(second.id, false);
    e.redo();
    expect(e.getState().boards.map((b) => b.id)).toEqual([first.id]);
  });

  it('reports a board lock when painting or editing pixels on a locked board', () => {
    const e = twoBoards();
    const notices: string[] = [];
    e.onNotice((n) => notices.push(n.type));
    const id = e.getState().doc.id;
    e.setBoardLocked(id, true);
    e.beginStroke({ x: 0, y: 0 }, false, { shift: false });
    e.fill();
    e.flip(true);
    expect(notices).toEqual(['boardLocked', 'boardLocked', 'boardLocked']);
    expect(e.getState().doc.layers[0].pixels.every((p) => p === 0)).toBe(true);
  });

  it('holds the deletion toast undo until the board is unlocked', () => {
    const e = twoBoards();
    const id = e.getState().doc.id;
    e.addLayer();
    const layer = e.getState().doc.layers[1].id;
    e.deleteLayer();
    e.setBoardLocked(id, true);
    expect(e.restoreDeleted()).toBe(false);
    expect(e.getState().doc.layers).toHaveLength(1);
    e.setBoardLocked(id, false);
    expect(e.restoreDeleted()).toBe(true);
    expect(e.getState().doc.layers[1].id).toBe(layer);
  });

  it('locks a board without changing its layers, blocks edits, and saves the lock', () => {
    const e = twoBoards();
    const [first, second] = e.getState().boards;
    e.setBoardLocked(second.id, true);
    expect(e.getState().boards[1].locked).toBe(true);
    const before = e.getState().doc.layers[0];
    const pixels = before.pixels.slice();
    e.moveBoard(second.id, 40, 8);
    e.resizeBoardTo({ x: 24, y: 0, w: 12, h: 12 });
    e.renameLayer(0, 'Changed');
    expect(e.beginStroke({ x: 1, y: 1 }, false, { shift: false })).toBe(false);
    expect(e.getState().boards[1]).toMatchObject({ x: 24, y: 0, width: 8, height: 8 });
    expect(e.getState().doc.layers[0].name).toBe(before.name);
    expect(e.getState().doc.layers[0].pixels).toEqual(pixels);
    expect(e.getState().doc.layers[0].locked).toBe(false);
    expect(e.moveLayerToBoard(before.id, first.id)).toBe(false);
    expect(e.deleteBoard(second.id)).toBe(false);
    e.switchBoard(first.id);
    expect(e.moveLayerToBoard(e.getState().doc.layers[0].id, second.id)).toBe(false);
    e.switchBoard(second.id);
    const saved = fileFromJson(fileToJson(e.fileBoards()));
    expect(saved[1].board?.locked).toBe(true);
    expect(saved[0].board?.locked).toBeFalsy();
    e.setBoardLocked(second.id, false);
    e.moveBoard(second.id, 40, 8);
    expect(e.getState().boards[1].x).toBe(40);
  });

  it('keeps a single board locked through the plain file format', () => {
    const e = new Editor();
    const id = e.getState().doc.id;
    e.setBoardLocked(id, true);
    expect(fileFromJson(fileToJson(e.fileBoards()))[0].board?.locked).toBe(true);
  });

  it('makes a file of its own a file of boards, opened on the new one', () => {
    const e = twoBoards();
    const s = e.getState();
    expect(s.files).toHaveLength(1);
    expect(s.files[0]).toMatchObject({ name: 'Icons', boards: 2 });
    expect(s.boards.map((b) => [b.name, b.x, b.y, b.width])).toEqual([
      ['Icons', 0, 0, 16],
      ['Small', 24, 0, 8],
    ]);
    expect(s.doc.name).toBe('Small');
    expect(s.activeId).toBe(s.files[0].id);
  });

  it('switches between boards, and reopens a file on the board last used', () => {
    const e = twoBoards();
    const [first, second] = e.getState().boards;
    e.switchBoard(first.id);
    expect(e.getState().doc.name).toBe('Icons');
    e.switchBoard(second.id);
    e.newFile(4, 4, 'Other');
    e.getState().doc.layers[0].pixels[0] = RED;
    e.switchFile(e.getState().files[0].id);
    expect(e.getState().doc.name).toBe('Small');
  });

  it('renames, moves and deletes boards, and renames the file apart from them', () => {
    const e = twoBoards();
    const small = e.getState().boards[1].id;
    e.renameBoard(small, 'Tiny');
    e.moveBoard(small, 40, 8);
    e.renameFile(e.getState().activeId, 'Sprites');
    const s = e.getState();
    expect(s.files[0].name).toBe('Sprites');
    expect(s.boards[1]).toMatchObject({ name: 'Tiny', x: 40, y: 8 });
    expect(e.deleteBoard(small)).toBe(true);
    expect(e.getState().boards).toHaveLength(1);
  });

  it('deletes, brings back and duplicates a whole file', () => {
    const e = twoBoards();
    e.newFile(4, 4, 'Other');
    e.getState().doc.layers[0].pixels[0] = RED;
    const icons = e.getState().files[0].id;
    e.duplicateFile(icons);
    expect(e.getState().files.map((f) => [f.name, f.boards])).toEqual([
      ['Icons', 2],
      ['Icons copy', 2],
      ['Other', 1],
    ]);
    e.deleteFile(icons);
    expect(e.getState().files.map((f) => f.name)).toEqual(['Icons copy', 'Other']);
    e.restoreDeleted();
    expect(e.getState().files.map((f) => f.boards)).toEqual([2, 2, 1]);
  });

  it('deletes several files and brings the whole batch back with one Undo', () => {
    const e = twoBoards();
    const icons = e.getState().files[0].id;
    e.newFile(4, 4, 'Other');
    const other = e.getState().activeId;

    expect(e.deleteFiles([icons, other])).toBe(2);
    expect(e.getState().files).toHaveLength(1);
    expect(e.restoreDeleted()).toBe(true);
    expect(e.getState().files.map((f) => [f.name, f.boards])).toEqual([
      ['Icons', 2],
      ['Other', 1],
    ]);
    expect(e.restoreDeleted()).toBe(false);
  });

  it('redraws pixels when adopting a document changed in another tab', () => {
    const e = twoBoards();
    const [original] = e.getDocuments();

    const adopted = {
      ...original,
      layers: original.layers.map((layer) => ({
        ...layer,
        pixels: layer.pixels.slice(),
      })),
    };
    adopted.layers[0].pixels[1] = RED;

    let redraws = 0;
    const unsubscribe = e.onPixels(() => redraws++);

    e.adoptDocuments([adopted]);
    unsubscribe();

    expect(e.getDocuments()[0].layers[0].pixels[1]).toBe(RED);
    expect(redraws).toBe(1);
  });

  it('deletes the only file and restores it without keeping the placeholder', () => {
    const e = twoBoards();
    const id = e.getState().files[0].id;

    expect(e.deleteFile(id)).toBe(true);
    expect(e.getState().files).toHaveLength(1);
    expect(e.getState().files[0]).toMatchObject({ boards: 0 });

    expect(e.restoreDeleted()).toBe(true);
    expect(e.getState().files).toHaveLength(1);
    expect(e.getState().files[0]).toMatchObject({
      name: 'Icons',
      boards: 2,
    });
  });

  it('saves a file of boards in one .baipix file, and keeps them in the workspace', () => {
    const e = twoBoards();
    const boards = fileFromJson(fileToJson(e.fileBoards()));
    expect(boards.map((b) => [b.name, b.board?.x, b.board?.fileName])).toEqual([
      ['Icons', 0, 'Icons'],
      ['Small', 24, 'Icons'],
    ]);
    expect(boards[0].board?.file).toBe(boards[1].board?.file);
    expect(boards[0].layers[0].pixels[0]).toBe(RED);
    // A file of one board stays a plain file.
    const one = new Editor();
    void one.getState();
    expect(JSON.parse(fileToJson(one.fileBoards())).version).toBe(1);
    // The workspace keeps each board's place.
    const back = fromStored(
      toStored({
        documents: e.getDocuments(),
        activeId: e.getState().doc.id,
        preferences: e.getPreferences(),
        ui: {},
      }),
    );
    expect(back!.documents.map((d) => d.board?.x)).toEqual([0, 24]);
  });

  it('adds a board beside the active one, duplicates it, and brings back a deleted one', () => {
    const e = twoBoards();
    e.addBoardBeside();
    const added = e.getState().boards[2];
    expect(added).toMatchObject({ x: 24 + 8 + 16, y: 0, width: 8, height: 8 });
    e.duplicateBoard(added.id);
    const copy = e.getState().boards[3];
    expect(copy).toMatchObject({ x: added.x + 8 + 16, width: 8 });
    expect(copy.name).toBe(`${added.name} copy`);
    e.deleteBoard(copy.id);
    expect(e.getState().boards).toHaveLength(3);
    e.restoreDeleted();
    expect(e.getState().boards).toHaveLength(4);
    expect(e.getState().doc.id).toBe(copy.id);
  });

  it('shares the palette between a file’s boards, undo included', () => {
    const e = twoBoards();
    e.setPalettePreset('pico8');
    const [first, second] = e.getState().boards;
    e.switchBoard(first.id);
    expect(e.getState().palette.key).toBe('pico8');
    e.addToPalette(RED);
    e.switchBoard(second.id);
    expect(e.getState().palette.colors).toContain(RED);
    e.switchBoard(first.id);
    e.undo();
    e.switchBoard(second.id);
    expect(e.getState().palette.colors).not.toContain(RED);
  });

  it('selects boards, the last one becoming active, and lets go of them when drawing', () => {
    const e = twoBoards();
    const [first, second] = e.getState().boards;
    e.selectBoards([first.id]);
    expect(e.getState()).toMatchObject({ selectedBoards: [first.id] });
    expect(e.getState().doc.id).toBe(first.id);
    e.selectBoards([second.id], true);
    expect(e.getState().selectedBoards).toEqual([first.id, second.id]);
    expect(e.getState().doc.id).toBe(second.id);
    e.setTool('pencil');
    e.beginStroke({ x: 1, y: 1 }, false, { shift: false });
    e.endStroke();
    expect(e.getState().selectedBoards).toEqual([]);
  });

  it('resizes a board by its left side, the drawing staying put in the file, in one undo step', () => {
    const e = twoBoards();
    const small = e.getState().boards[1];
    e.switchBoard(small.id);
    e.getState().doc.layers[0].pixels[0] = RED;
    // Pull the left side 4 pixels further left: 4 wider, 4 pixels to the left in the file.
    e.resizeBoardTo({ x: small.x - 4, y: small.y, w: small.width + 4, h: small.height });
    const grown = e.getState().boards[1];
    expect(grown).toMatchObject({ x: small.x - 4, width: small.width + 4 });
    expect(e.getState().doc.layers[0].pixels[4]).toBe(RED);
    e.undo();
    expect(e.getState().boards[1]).toMatchObject({ x: small.x, width: small.width });
  });

  it('keeps a board where it was moved, and its new name, when a drawing step is undone', () => {
    const e = twoBoards();
    const small = e.getState().boards[1];
    e.switchBoard(small.id);
    e.setTool('pencil');
    e.beginStroke({ x: 1, y: 1 }, false, { shift: false });
    e.endStroke();
    e.moveBoard(small.id, 60, 30);
    e.renameBoard(small.id, 'Moved');
    e.undo();
    expect(e.getState().boards[1]).toMatchObject({ name: 'Moved', x: 60, y: 30 });
  });

  it('deletes the selected boards in one go, one Undo bringing them back', () => {
    const e = twoBoards();
    e.addBoardBeside();
    const ids = e.getState().boards.map((b) => b.id);
    expect(e.deleteBoards(ids.slice(1))).toBe(2);
    expect(e.getState().boards.map((b) => b.id)).toEqual([ids[0]]);
    e.restoreDeleted();
    expect(e.getState().boards).toHaveLength(3);
  });

  it('brings deleted boards back with Undo, and deletes them again with Redo', () => {
    const e = twoBoards();
    const [icons, small] = e.getState().boards.map((b) => b.id);
    e.switchBoard(icons);
    // Something drawn before on Icons stays: Undo takes the boards first.
    e.setTool('pencil');
    e.beginStroke({ x: 3, y: 3 }, false, { shift: false });
    e.endStroke();
    e.deleteBoard(small);
    expect(e.getState().canUndo).toBe(true);
    e.undo();
    expect(e.getState().boards.map((b) => b.id)).toEqual([icons, small]);
    expect(e.getState().doc.id).toBe(small);
    expect(e.getState().canRedo).toBe(true);
    e.redo();
    expect(e.getState().boards.map((b) => b.id)).toEqual([icons]);
    e.undo();
    expect(e.getState().boards).toHaveLength(2);
    // Then the drawing.
    e.switchBoard(icons);
    e.undo();
    expect(e.getState().doc.layers[0].pixels[3 * 16 + 3]).toBe(0);
  });

  it('undoes and redoes boards moved and aligned, then deleted, in order', () => {
    const e = twoBoards();
    const [icons, small] = e.getState().boards.map((b) => b.id);
    const places = () => e.getState().boards.map((b) => [b.x, b.y]);
    // A drag: one step, however many moves.
    e.beginBoardMove();
    e.moveBoard(small, 30, 10);
    e.moveBoard(small, 32, 20);
    e.endBoardMove();
    e.selectBoards([icons, small]);
    e.alignBoards('top');
    expect(places()).toEqual([
      [0, 0],
      [32, 0],
    ]);
    e.deleteBoard(small);
    e.undo();
    expect(e.getState().boards).toHaveLength(2);
    e.undo();
    expect(places()).toEqual([
      [0, 0],
      [32, 20],
    ]);
    e.undo();
    expect(places()).toEqual([
      [0, 0],
      [24, 0],
    ]);
    expect(e.getState().canUndo).toBe(false);
    e.redo();
    e.redo();
    expect(places()).toEqual([
      [0, 0],
      [32, 0],
    ]);
    e.redo();
    expect(e.getState().boards).toHaveLength(1);
  });

  it('forgets the deleted boards for Undo once something else is done', () => {
    const e = twoBoards();
    const [icons, small] = e.getState().boards.map((b) => b.id);
    e.deleteBoard(small);
    e.setTool('pencil');
    e.beginStroke({ x: 3, y: 3 }, false, { shift: false });
    e.endStroke();
    e.undo();
    expect(e.getState().boards.map((b) => b.id)).toEqual([icons]);
  });

  it('can be left with no board, then makes one or brings them back', () => {
    const e = twoBoards();
    const ids = e.getState().boards.map((b) => b.id);
    expect(e.deleteBoards(ids)).toBe(2);
    let s = e.getState();
    expect(s.boards).toEqual([]);
    expect(s.files[0]).toMatchObject({ name: 'Icons', boards: 0 });
    // Nothing to draw on.
    e.setTool('pencil');
    expect(e.beginStroke({ x: 0, y: 0 }, false, { shift: false })).toBe(false);
    // Saved and opened again, it still has none.
    const again = fileFromJson(fileToJson(e.fileBoards()));
    expect(again.map((d) => d.board?.empty)).toEqual([true]);
    // Undo brings them back, and the blank board goes.
    e.restoreDeleted();
    expect(e.getState().boards.map((b) => b.id)).toEqual(ids);
    expect(e.fileBoards()).toHaveLength(2);
    // A new board takes the blank one's place.
    e.deleteBoards(ids);
    e.addBoard(0, 0, 10, 6);
    s = e.getState();
    expect(s.boards).toHaveLength(1);
    expect(e.fileBoards()).toHaveLength(1);
    expect(s.doc).toMatchObject({ width: 10, height: 6 });
    expect(s.doc.board?.empty).toBeUndefined();
    expect(s.files[0]).toMatchObject({ name: 'Icons', boards: 1 });
  });

  it('copies a board where asked, for Alt-drag', () => {
    const e = twoBoards();
    const small = e.getState().boards[1];
    e.duplicateBoard(small.id, { x: 24, y: 20 });
    expect(e.getState().boards[2]).toMatchObject({ name: 'Small copy', x: 24, y: 20, width: 8 });
    expect(e.getState().doc.id).toBe(e.getState().boards[2].id);
  });

  it('aligns the selected boards against the box they fill together', () => {
    const e = twoBoards();
    const [icons, small] = e.getState().boards;
    e.moveBoard(small.id, 24, 30);
    e.selectBoards([icons.id, small.id]);
    e.align('top');
    expect(e.getState().boards.map((b) => b.y)).toEqual([0, 0]);
    e.align('bottom');
    // Icons is 16 tall, Small 8: their bottoms meet at 16.
    expect(e.getState().boards.map((b) => b.y + b.height)).toEqual([16, 16]);
    e.align('left');
    expect(e.getState().boards.map((b) => b.x)).toEqual([0, 0]);
  });

  it('moves a layer onto another board, where it was in the file, the first board keeping a layer', () => {
    const e = twoBoards();
    const [icons, small] = e.getState().boards;
    e.switchBoard(icons.id);
    const layer = e.getState().doc.layers[0];
    // One pixel, at (15, 1) in Icons. Small sits 24 pixels to the right of Icons.
    layer.pixels.fill(0);
    layer.pixels[1 * 16 + 15] = RED;
    expect(e.moveLayerToBoard(layer.id, small.id)).toBe(true);
    const s = e.getState();
    expect(s.doc.id).toBe(small.id);
    const moved = s.doc.layers.at(-1)!;
    expect(moved.id).toBe(layer.id);
    // (15, 1) in Icons is (-9, 1) in Small: outside it, kept outside.
    expect(moved.outside).toMatchObject({ x: -9, y: 1 });
    e.switchBoard(icons.id);
    expect(e.getState().doc.layers).toHaveLength(1);
    expect(e.getState().doc.layers[0].id).not.toBe(layer.id);
  });

  describe('components across boards', () => {
    const BLUE = pack(0, 0, 255);
    /** Icons (16×16) holds a 1×1 red component at (0, 0); Small (8×8) is beside it. */
    function withComponent() {
      const e = twoBoards();
      const [icons, small] = e.getState().boards;
      e.switchBoard(icons.id);
      e.createComponent();
      const master = e.getState().doc.layers[e.getState().doc.activeLayer];
      return { e, icons, small, master };
    }
    const layerOn = (e: Editor, boardId: string, test: (l: Layer) => boolean) => {
      e.switchBoard(boardId);
      return e.getState().doc.layers.find(test);
    };
    /** Paints the master blue with the pencil, on its board. */
    const repaint = (e: Editor, boardId: string, masterId: string) => {
      e.switchBoard(boardId);
      e.setActiveLayer(e.getState().doc.layers.findIndex((l) => l.id === masterId));
      e.setColor('primary', BLUE);
      e.setTool('pencil');
      e.beginStroke({ x: 0, y: 0 }, false, { shift: false });
      e.endStroke();
    };

    it('places an instance on another board, which follows the component', () => {
      const { e, icons, small, master } = withComponent();
      e.switchBoard(small.id);
      expect(e.addInstanceAt(master.id, { x: 3, y: 4 })).toBe(true);
      const instance = e.getState().doc.layers[e.getState().doc.activeLayer];
      expect(instance.instance?.of).toBe(master.id);
      // The small board is 8 wide: the sprite lands at (3, 4) on it.
      expect(instance.pixels[4 * 8 + 3]).toBe(RED);
      repaint(e, icons.id, master.id);
      expect(layerOn(e, small.id, (l) => l.id === instance.id)!.pixels[4 * 8 + 3]).toBe(BLUE);
    });

    it('moves an instance to another board, still linked', () => {
      const { e, icons, small, master } = withComponent();
      e.addInstanceAt(master.id, { x: 5, y: 5 });
      const instance = e.getState().doc.layers[e.getState().doc.activeLayer];
      expect(e.moveLayerToBoard(instance.id, small.id)).toBe(true);
      // Icons is at (0, 0), Small at (24, 0): the sprite moves 24 to the left, off Small's canvas.
      const moved = e.getState().doc.layers.find((l) => l.id === instance.id)!;
      expect(moved.instance).toEqual({ of: master.id, x: 5 - 24, y: 5 });
      expect(e.getState().doc.id).toBe(small.id);
      repaint(e, icons.id, master.id);
      expect(layerOn(e, small.id, (l) => l.id === instance.id)?.instance?.of).toBe(master.id);
    });

    it('moves a component to another board, its instances still following it', () => {
      const { e, icons, small, master } = withComponent();
      e.addInstanceAt(master.id, { x: 5, y: 5 });
      const instance = e.getState().doc.layers[e.getState().doc.activeLayer];
      e.switchBoard(icons.id);
      expect(e.moveLayerToBoard(master.id, small.id)).toBe(true);
      const moved = e.getState().doc.layers.find((l) => l.id === master.id)!;
      expect(moved.component).toBeTruthy();
      repaint(e, small.id, master.id);
      const copy = layerOn(e, icons.id, (l) => l.id === instance.id)!;
      expect(copy.instance?.of).toBe(master.id);
      expect(copy.pixels.some((c) => c === BLUE)).toBe(true);
    });

    it('lets a component go outside the boards', () => {
      const { e, master } = withComponent();
      const documents = e.getDocuments().length;
      expect(e.moveLayerOut(master.id)).toBe(true);
      expect(e.getDocuments().length).toBe(documents + 1);
      expect(e.getState().doc.layers.some((l) => l.id === master.id && l.component)).toBe(true);
    });

    it('keeps the link across boards in .baipix files and in the workspace', () => {
      const { e, small, master } = withComponent();
      e.switchBoard(small.id);
      e.addInstanceAt(master.id, { x: 3, y: 4 });
      const boards = e.fileBoards();
      const back = fileFromJson(fileToJson(boards));
      const [icons2, small2] = back;
      const master2 = icons2.layers.find((l) => l.component)!;
      const instance2 = small2.layers.find((l) => l.instance)!;
      expect(instance2.instance?.of).toBe(master2.id);
      // New ids: the file opened next to the one it came from shares none with it.
      expect(master2.id).not.toBe(master.id);
      expect(instance2.pixels[4 * 8 + 3]).toBe(RED);
      // An older reader finds no master by index: the instance shows as its pixels.
      const json = JSON.parse(fileToJson(boards));
      expect(json.boards[1].layers.find((l: { instance?: unknown }) => l.instance).instance.of).toBe(-1);
      const restored = fromStored(
        toStored({ documents: e.getDocuments(), activeId: icons2.id, preferences: {}, ui: {} }),
      )!;
      const s2 = restored.documents.find((d) => d.id === small.id)!;
      const i2 = s2.layers.find((l) => l.instance)!;
      expect(
        restored.documents.some((d) => d.layers.some((l) => l.id === i2.instance!.of && l.component)),
      ).toBe(true);
    });

    it('copies a file with its instances pointing at the copied components', () => {
      const { e, small, master } = withComponent();
      e.switchBoard(small.id);
      e.addInstanceAt(master.id, { x: 3, y: 4 });
      const file = e.getState().activeId;
      e.duplicateFile(file);
      const copies = e.fileBoards();
      const copyMaster = copies.flatMap((d) => d.layers).find((l) => l.component)!;
      const copyInstance = copies.flatMap((d) => d.layers).find((l) => l.instance)!;
      expect(copyMaster.id).not.toBe(master.id);
      expect(copyInstance.instance?.of).toBe(copyMaster.id);
    });

    it('puts instances on other boards back when undoing a frame that grew', () => {
      const { e, icons, small, master } = withComponent();
      // The master moved to (5, 5), so a stroke at (3, 3) grows its frame up and to the left.
      e.setTool('move');
      e.beginStroke({ x: 0, y: 0 }, false, { shift: false });
      e.moveStroke({ x: 5, y: 5 }, { shift: false });
      e.endStroke();
      e.switchBoard(small.id);
      e.addInstanceAt(master.id, { x: 3, y: 4 });
      const id = e.getState().doc.layers[e.getState().doc.activeLayer].id;
      const instance = () => layerOn(e, small.id, (l) => l.id === id)!;
      e.switchBoard(icons.id);
      e.setActiveLayer(e.getState().doc.layers.findIndex((l) => l.id === master.id));
      e.setColor('primary', BLUE);
      e.setTool('pencil');
      e.beginStroke({ x: 3, y: 3 }, false, { shift: false });
      e.endStroke();
      expect(instance().instance).toMatchObject({ x: 1, y: 2 });
      e.switchBoard(icons.id);
      e.undo();
      expect(instance().instance).toMatchObject({ x: 3, y: 4 });
      expect(instance().pixels[4 * 8 + 3]).toBe(RED);
      e.switchBoard(icons.id);
      e.redo();
      expect(instance().instance).toMatchObject({ x: 1, y: 2 });
      expect(instance().pixels[4 * 8 + 3]).toBe(RED);
      expect(instance().pixels[2 * 8 + 1]).toBe(BLUE);
    });
  });

  it('brings back with Align a drawing moved off the board', () => {
    const e = new Editor();
    e.newFile(16, 16, 'Off');
    const doc = () => e.getState().doc;
    doc().layers[0].pixels[2 * 16 + 2] = RED;
    // Dragged 40 pixels to the right with the Move tool: past the right edge, out of sight.
    e.setTool('move');
    e.beginStroke({ x: 2, y: 2 }, false, { shift: false });
    e.moveStroke({ x: 42, y: 2 }, { shift: false });
    e.endStroke();
    expect([...doc().layers[0].pixels].some((c) => c)).toBe(false);
    e.align('left');
    expect(doc().layers[0].pixels[2 * 16]).toBe(RED);
  });

  describe('selecting boards with a marquee', () => {
    function threeBoards() {
      const e = twoBoards();
      e.addBoard(40, 0, 8, 8, 'Third');
      const [icons, small, third] = e.getState().boards;
      // Active board is Icons at (0, 0), so coordinates in the tests match file pixels.
      e.switchBoard(icons.id);
      e.setTool('move');
      return { e, icons, small, third };
    }

    function marquee(e: Editor, from: { x: number; y: number }, to: { x: number; y: number }, add = false) {
      e.beginStroke(from, false, { shift: add, add });
      e.moveStroke(to, { shift: add, add });
      e.endStroke();
    }

    it('selects the boards touched by a marquee started outside every board', () => {
      const { e, icons, small } = threeBoards();

      marquee(e, { x: -4, y: -4 }, { x: 26, y: 4 });

      expect(e.getState().selectedBoards).toEqual([icons.id, small.id]);
      expect(e.getState().doc.id).toBe(small.id);
      expect(e.marqueeRect()).toBeNull();
    });

    it('switches the active board to the last marquee-selected board on release, not mid-drag', () => {
      const { e, icons, small } = threeBoards();

      e.beginStroke({ x: 22, y: -4 }, false, { shift: false, add: false });
      e.moveStroke({ x: 26, y: 4 }, { shift: false, add: false });
      expect(e.getState().selectedBoards).toEqual([small.id]);
      expect(e.getState().doc.id).toBe(icons.id);

      e.endStroke();
      expect(e.getState().selectedBoards).toEqual([small.id]);
      expect(e.getState().doc.id).toBe(small.id);
    });

    it('adds to already selected boards with Shift without toggling them off', () => {
      const { e, icons, small, third } = threeBoards();
      e.selectBoards([icons.id]);

      marquee(e, { x: -4, y: -4 }, { x: 42, y: 4 }, true);

      expect(e.getState().selectedBoards).toEqual([icons.id, small.id, third.id]);
    });

    it('clears board selection on a plain click outside every board, and keeps it with Shift', () => {
      const { e, icons, small } = threeBoards();
      e.selectBoards([icons.id, small.id]);

      e.beginStroke({ x: -10, y: -10 }, false, { shift: true, add: true });
      e.endStroke();
      expect(e.getState().selectedBoards).toEqual([icons.id, small.id]);

      e.beginStroke({ x: -10, y: -10 }, false, { shift: false, add: false });
      e.endStroke();
      expect(e.getState().selectedBoards).toEqual([]);
    });

    it('keeps selecting the active board layers when started inside a board', () => {
      const { e, icons, small } = threeBoards();
      const firstLayer = e.getState().doc.layers[0];
      e.addLayer();
      const secondLayer = e.getState().doc.layers[1];
      secondLayer.pixels[6 * 16 + 6] = RED;
      e.setActiveLayer(0);

      e.selectBoards([icons.id, small.id]);
      e.switchBoard(icons.id);

      // Inside Icons (16×16): covers secondLayer at (6, 6), misses firstLayer at (0, 0).
      marquee(e, { x: 10, y: 10 }, { x: 4, y: 4 });

      expect(e.getState().selectedBoards).toEqual([]);
      expect(e.getState().selectedLayers).toEqual([secondLayer.id]);
      expect(e.getState().selectedLayers).not.toContain(firstLayer.id);
      expect(e.getState().layerFramed).toBe(true);
    });

    it('selects both boards and free layers when dragging outside boards from the free zone', () => {
      const { e, small } = threeBoards();
      const layer = e.getState().doc.layers[0];
      // Drag the red pixel from Icons (0, 0) out between Icons and Small at (20, 2).
      e.beginStroke({ x: 0, y: 0 }, false, { shift: false });
      e.moveStroke({ x: 20, y: 2 }, { shift: false });
      e.endStroke();
      expect(e.moveLayerOut(layer.id)).toBe(true);
      expect(e.getState().doc.board?.free).toBe(true);

      // Free zone origin is at (20, 2); start at (-2, -2) in its coords → (18, 0) in file coords.
      marquee(e, { x: -2, y: -2 }, { x: 6, y: 4 });

      expect(e.getState().selectedBoards).toEqual([small.id]);
      expect(e.getState().selectedLayers).toEqual([layer.id]);
      expect(e.getState().layerFramed).toBe(true);
    });

    it('supports aligning, moving and deleting boards selected with a marquee', () => {
      const { e, icons, small, third } = threeBoards();
      e.moveBoard(small.id, 24, 10);

      marquee(e, { x: -4, y: -4 }, { x: 26, y: 12 });
      expect(e.getState().selectedBoards).toEqual([icons.id, small.id]);

      e.align('top');
      expect(
        e
          .getState()
          .boards.slice(0, 2)
          .map((b) => b.y),
      ).toEqual([0, 0]);

      e.beginBoardMove();
      e.moveBoard(icons.id, 5, 5);
      e.moveBoard(small.id, 29, 5);
      e.endBoardMove();
      expect(
        e
          .getState()
          .boards.slice(0, 2)
          .map((b) => [b.x, b.y]),
      ).toEqual([
        [5, 5],
        [29, 5],
      ]);

      e.undo();
      expect(
        e
          .getState()
          .boards.slice(0, 2)
          .map((b) => [b.x, b.y]),
      ).toEqual([
        [0, 0],
        [24, 0],
      ]);

      expect(e.deleteBoards(e.getState().selectedBoards)).toBe(2);
      expect(e.getState().boards.map((b) => b.id)).toEqual([third.id]);

      e.undo();
      expect(e.getState().boards).toHaveLength(3);
    });
  });
});
