import { describe, expect, it } from 'vitest';
import { pack } from '../src/engine/color';
import { Editor } from '../src/engine/editor';
import { celOf } from '../src/engine/frames';
import { boardClipFromHtml, boardClipHtml, decodeBoardClip, encodeBoardClip } from '../src/storage/boardClip';

const RED = pack(255, 0, 0);
const BLUE = pack(0, 0, 255);
const BOARD_SPACING = 16;

/** An editor with a new file whose board has one red pixel at (1, 0). */
function fileWithBoard(name: string, width = 8, height = 8) {
  const editor = new Editor();
  editor.newFile(width, height, name);

  const { doc } = editor.getState();
  doc.layers[0].pixels[1] = RED;

  return editor;
}

describe('copy and paste boards', () => {
  it('pastes a board in the same file to the right of all existing boards with its name, layers and frames', () => {
    const e = fileWithBoard('Icons', 8, 8);
    const first = e.getState().doc.id;
    e.addLayer();
    e.getState().doc.layers[1].name = 'Details';
    e.addFrame();
    e.getState().doc.layers[1].pixels[3 * 8 + 3] = BLUE;
    e.setFrame(0);

    // Add a second board so we verify placement is to the right of ALL boards, not just the active one.
    e.addBoard(24, 5, 10, 10, 'Right');
    const second = e.getState().doc.id;

    // Copy the first board and paste while the first board is active.
    e.switchBoard(first);
    const clip = e.copyBoard(first)!;
    expect(clip.doc.name).toBe('Icons');
    expect(e.pasteBoard()).toBe(true);

    const s = e.getState();
    expect(s.boards).toHaveLength(3);
    const pasted = s.doc;
    expect(pasted.id).not.toBe(first);
    expect(pasted.id).not.toBe(second);
    expect(pasted.name).toBe('Icons');
    // Rightmost board is `second` at x=24, width=10 => right=34; new board lands at 34 + 16 = 50, y=5.
    expect(pasted.board?.x).toBe(24 + 10 + BOARD_SPACING);
    expect(pasted.board?.y).toBe(5);
    expect(pasted.layers.map((l) => l.name)).toEqual(['Layer 1', 'Details']);
    expect(celOf(pasted, pasted.layers[1], 0).pixels[3 * 8 + 3]).toBe(0);
    expect(celOf(pasted, pasted.layers[1], 1).pixels[3 * 8 + 3]).toBe(BLUE);
    expect(s.selectedBoards).toEqual([pasted.id]);
  });

  it('pastes a board into another file via clipboard HTML', () => {
    const e = fileWithBoard('Source', 8, 8);
    e.getState().doc.layers[0].name = 'Art';
    e.getState().doc.layers[0].pixels[2] = BLUE;
    const clip = e.copyBoard()!;
    const html = boardClipHtml(clip);
    const decoded = boardClipFromHtml(html)!;
    expect(decoded).not.toBeNull();
    expect(decoded.id).toBe(clip.id);

    // Create a second file in the same editor.
    e.newFile(12, 12, 'Target');
    const targetId = e.getState().doc.id;
    expect(e.pasteBoard(decoded)).toBe(true);

    const s = e.getState();
    expect(s.boards).toHaveLength(2);
    expect(s.boards[0].id).toBe(targetId);
    const pasted = s.doc;
    expect(pasted.name).toBe('Source');
    expect(pasted.width).toBe(8);
    expect(pasted.height).toBe(8);
    expect(pasted.board?.x).toBe(12 + BOARD_SPACING);
    expect(pasted.layers[0].name).toBe('Art');
    expect(pasted.layers[0].pixels[2]).toBe(BLUE);
  });

  it('pastes a board into another editor via clipboard HTML', () => {
    const source = fileWithBoard('Source', 8, 8);
    source.getState().doc.layers[0].name = 'Art';
    source.getState().doc.layers[0].pixels[2] = BLUE;

    // Copy and serialize in the source editor.
    const clip = source.copyBoard()!;
    const html = boardClipHtml(clip);
    const decoded = boardClipFromHtml(html)!;

    // Paste into a separate editor, with no shared in-memory clipboard.
    const target = fileWithBoard('Target', 12, 12);
    const targetId = target.getState().doc.id;

    expect(target.pasteBoard(decoded)).toBe(true);

    const state = target.getState();
    expect(state.boards).toHaveLength(2);
    expect(state.boards[0].id).toBe(targetId);

    const pasted = state.doc;
    expect(pasted.name).toBe('Source');
    expect(pasted.width).toBe(8);
    expect(pasted.height).toBe(8);
    expect(pasted.board?.x).toBe(12 + BOARD_SPACING);
    expect(pasted.layers[0].name).toBe('Art');
    expect(pasted.layers[0].pixels[2]).toBe(BLUE);
  });

  it('keeps component links when the master is on the copied board', () => {
    const e = fileWithBoard('WithMaster', 8, 8);
    e.createComponent();
    const masterId = e.getState().doc.layers[0].id;
    e.addInstanceAt(masterId, { x: 4, y: 4 });

    const clip = e.copyBoard()!;
    const decoded = boardClipFromHtml(boardClipHtml(clip))!;
    expect(e.pasteBoard(decoded)).toBe(true);

    const pasted = e.getState().doc;
    const newMaster = pasted.layers[0];
    const newInstance = pasted.layers[1];
    expect(newMaster.id).not.toBe(masterId);
    expect(newMaster.component).toBeDefined();
    expect(newInstance.instance?.of).toBe(newMaster.id);
    expect(newInstance.pixels[4 * 8 + 4]).toBe(RED);
  });

  it('turns instances of masters on other boards into plain layers keeping their pixels', () => {
    const e = fileWithBoard('MasterBoard', 8, 8);
    e.createComponent();
    const masterId = e.getState().doc.layers[0].id;

    e.addBoard(24, 0, 8, 8, 'InstanceBoard');
    const instanceBoardId = e.getState().doc.id;
    e.addInstanceAt(masterId, { x: 2, y: 3 });

    const clip = e.copyBoard(instanceBoardId)!;
    const decoded = boardClipFromHtml(boardClipHtml(clip))!;
    expect(e.pasteBoard(decoded)).toBe(true);

    const pasted = e.getState().doc;
    const plain = pasted.layers.find((l) => l.pixels[3 * 8 + 2] === RED);
    expect(plain).toBeDefined();
    expect(plain?.instance).toBeUndefined();
  });

  it('undoes and redoes pasting a board, including into a file with no boards', () => {
    const e = fileWithBoard('A', 8, 8);
    const first = e.getState().doc.id;
    e.copyBoard(first);
    e.pasteBoard();
    expect(e.getState().boards).toHaveLength(2);
    const pastedId = e.getState().doc.id;

    e.undo();
    expect(e.getState().boards.map((b) => b.id)).toEqual([first]);
    expect(e.getState().doc.id).toBe(first);

    e.redo();
    expect(e.getState().boards.map((b) => b.id)).toEqual([first, pastedId]);
    expect(e.getState().doc.id).toBe(pastedId);

    // Deleting all boards leaves an empty file; pasting replaces the placeholder at (0, 0).
    e.deleteBoards(e.getState().boards.map((b) => b.id));
    expect(e.getState().boards).toHaveLength(0);
    e.pasteBoard();
    expect(e.getState().boards).toHaveLength(1);
    expect(e.getState().doc.board?.x).toBe(0);
    expect(e.getState().doc.board?.y).toBe(0);
    e.undo();
    expect(e.getState().boards).toHaveLength(0);
  });

  it('restores a plain file without board metadata on Undo and reapplies it on Redo', () => {
    const e = fileWithBoard('Source', 8, 8);
    const clip = e.copyBoard()!;
    const decoded = boardClipFromHtml(boardClipHtml(clip))!;

    e.newFile(12, 12, 'PlainTarget');
    const targetDoc = e.getState().doc;
    expect(targetDoc.board).toBeUndefined();

    expect(e.pasteBoard(decoded)).toBe(true);
    expect(targetDoc.board).toBeDefined();
    expect(e.getState().boards).toHaveLength(2);
    const pastedId = e.getState().doc.id;

    e.undo();
    expect(e.getState().boards.map((b) => b.id)).toEqual([targetDoc.id]);
    expect(e.getState().doc.id).toBe(targetDoc.id);
    expect(e.getState().doc.board).toBeUndefined();

    e.redo();
    expect(e.getState().boards.map((b) => b.id)).toEqual([targetDoc.id, pastedId]);
    expect(targetDoc.board?.file).toBe(targetDoc.id);
    expect(e.getState().doc.board?.file).toBe(targetDoc.id);
    expect(e.getState().doc.id).toBe(pastedId);
  });

  it('preserves Layer.outside pixels through the system clipboard', () => {
    const e = fileWithBoard('WithOutside', 8, 8);
    const layer = e.getState().doc.layers[0];
    const outsidePixels = new Uint32Array(2 * 2);
    outsidePixels[0] = BLUE;
    layer.outside = { x: -2, y: 0, w: 2, h: 2, pixels: outsidePixels };

    const clip = e.copyBoard()!;
    const decoded = boardClipFromHtml(boardClipHtml(clip))!;
    expect(decoded.doc.layers[0].outside).toEqual({
      x: -2,
      y: 0,
      w: 2,
      h: 2,
      pixels: outsidePixels,
    });

    e.newFile(8, 8, 'Target');
    expect(e.pasteBoard(decoded)).toBe(true);
    expect(e.getState().doc.layers[0].outside).toEqual({
      x: -2,
      y: 0,
      w: 2,
      h: 2,
      pixels: outsidePixels,
    });
  });

  it('tracks clipboard precedence and ignores non-board HTML', () => {
    const e = fileWithBoard('A', 8, 8);
    const clip = e.copyBoard()!;
    const back = boardClipFromHtml(boardClipHtml(clip))!;
    expect(e.hasClipboard()).toBe(true);
    expect(e.isOlderBoardCopy(back)).toBe(false);

    e.selectAll();
    e.copy();
    expect(e.isOlderBoardCopy(back)).toBe(true);

    const layerFrag = e.copyLayers()!;
    e.copyBoard();
    expect(e.isOlderCopy(layerFrag)).toBe(true);

    expect(boardClipFromHtml('<b>hello</b>')).toBeNull();
  });
});

describe('board clipboard payload version validation', () => {
  it('decodes a valid version 1 payload', () => {
    const e = fileWithBoard('Valid', 8, 8);
    const clip = e.copyBoard()!;
    const decoded = decodeBoardClip(encodeBoardClip(clip));

    expect(decoded).not.toBeNull();
    expect(decoded?.id).toBe(clip.id);
    expect(decoded?.doc.name).toBe('Valid');
  });

  it('rejects a version 2 payload', () => {
    const e = fileWithBoard('Future', 8, 8);
    const payload = JSON.parse(encodeBoardClip(e.copyBoard()!)) as Record<string, unknown>;
    payload.version = 2;

    expect(decodeBoardClip(JSON.stringify(payload))).toBeNull();
  });

  it('rejects a payload without a version field', () => {
    const e = fileWithBoard('MissingVersion', 8, 8);
    const payload = JSON.parse(encodeBoardClip(e.copyBoard()!)) as Record<string, unknown>;
    delete payload.version;

    expect(decodeBoardClip(JSON.stringify(payload))).toBeNull();
  });

  it('rejects a payload with an incorrectly typed version', () => {
    const e = fileWithBoard('StringVersion', 8, 8);
    const payload = JSON.parse(encodeBoardClip(e.copyBoard()!)) as Record<string, unknown>;
    payload.version = '1';

    expect(decodeBoardClip(JSON.stringify(payload))).toBeNull();
  });
});
