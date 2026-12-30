import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { pack } from '../src/engine/color';
import { makeComponent } from '../src/engine/components';
import { createDocument, MAX_SIZE } from '../src/engine/document';
import { Editor } from '../src/engine/editor';
import {
  createLibraryItem,
  libraryItemFromComponent,
  libraryItemFromLayer,
  libraryItemFromSelection,
  mergeLibraryChanges,
  removeLibraryItem,
  renameLibraryItems,
} from '../src/engine/library';
import { IndexedDbStorage } from '../src/storage/indexedDb';
import { readStoredLibraryItem, storeLibraryItem } from '../src/storage/library';

const RED = pack(255, 0, 0);
const BLUE = pack(0, 0, 255);
const GREEN = pack(0, 255, 0);

describe('engine library helpers', () => {
  it('validates dimensions and pixel length', () => {
    expect(
      createLibraryItem({
        kind: 'sprite',
        name: 'Bad size',
        width: 0,
        height: 4,
        pixels: new Uint32Array(0),
      }),
    ).toBeNull();

    expect(
      createLibraryItem({
        kind: 'sprite',
        name: 'Too big',
        width: MAX_SIZE + 1,
        height: 1,
        pixels: new Uint32Array(MAX_SIZE + 1),
      }),
    ).toBeNull();

    expect(
      createLibraryItem({
        kind: 'tile',
        name: 'Wrong length',
        width: 2,
        height: 2,
        pixels: new Uint32Array(3),
      }),
    ).toBeNull();
  });

  it('extracts a trimmed sprite from a selection and returns null when empty', () => {
    const doc = createDocument('Scene', 6, 6);
    const layer = doc.layers[0];
    layer.pixels[2 * 6 + 2] = RED;
    layer.pixels[3 * 6 + 3] = BLUE;

    const item = libraryItemFromSelection(doc, layer, { x: 1, y: 1, w: 4, h: 4 }, 'sprite', 'Hero', 100);
    expect(item).not.toBeNull();
    expect(item!.kind).toBe('sprite');
    expect(item!.width).toBe(2);
    expect(item!.height).toBe(2);
    expect([...item!.pixels]).toEqual([RED, 0, 0, BLUE]);

    const empty = libraryItemFromSelection(doc, layer, { x: 0, y: 0, w: 2, h: 2 }, 'sprite', 'Empty');
    expect(empty).toBeNull();
  });

  it('preserves the full selection dimensions and transparent padding for a tile', () => {
    const doc = createDocument('Tiles', 6, 6);
    const layer = doc.layers[0];
    layer.pixels[2 * 6 + 2] = GREEN;
    layer.pixels[3 * 6 + 4] = GREEN;

    const item = libraryItemFromSelection(doc, layer, { x: 1, y: 1, w: 4, h: 4 }, 'tile', 'Grass', 200);

    expect(item).not.toBeNull();
    expect(item!.kind).toBe('tile');
    expect(item!.width).toBe(4);
    expect(item!.height).toBe(4);
    expect([...item!.pixels]).toEqual([0, 0, 0, 0, 0, GREEN, 0, 0, 0, 0, 0, GREEN, 0, 0, 0, 0]);
  });

  it('preserves the full canvas dimensions and transparent padding for a tile from a layer', () => {
    const doc = createDocument('Tiles', 4, 4);
    const layer = doc.layers[0];
    layer.pixels[1 * 4 + 1] = GREEN;
    layer.pixels[1 * 4 + 2] = GREEN;

    const item = libraryItemFromLayer(doc, layer, 'tile', 'Grass', 200);

    expect(item).not.toBeNull();
    expect(item!.kind).toBe('tile');
    expect(item!.width).toBe(4);
    expect(item!.height).toBe(4);
    expect([...item!.pixels]).toEqual([0, 0, 0, 0, 0, GREEN, GREEN, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('extracts a component at its exact frame size and preserves animation frames and durations', () => {
    const doc = createDocument('Anim', 4, 4);
    const layer = doc.layers[0];
    layer.pixels[1 * 4 + 1] = RED;
    doc.frames = [
      { id: 'f1', duration: 120 },
      { id: 'f2', duration: 240 },
    ];
    doc.activeFrame = 0;

    const frame2Pixels = new Uint32Array(16);
    frame2Pixels[2 * 4 + 2] = BLUE;
    layer.cels = [null, { pixels: frame2Pixels }];

    expect(makeComponent(doc, 0, { x: 1, y: 1, w: 2, h: 2 })).toBe(true);

    const item = libraryItemFromComponent(doc, layer, 'Blink', 300);
    expect(item).not.toBeNull();
    expect(item!.kind).toBe('component');
    expect(item!.width).toBe(2);
    expect(item!.height).toBe(2);
    expect([...item!.pixels]).toEqual([RED, 0, 0, 0]);
    expect(item!.frames).toHaveLength(2);
    expect(item!.frames![0].duration).toBe(120);
    expect([...item!.frames![0].pixels]).toEqual([RED, 0, 0, 0]);
    expect(item!.frames![1].duration).toBe(240);
    expect([...item!.frames![1].pixels]).toEqual([0, 0, 0, BLUE]);
  });

  it('renames and removes items immutably', () => {
    const first = createLibraryItem({
      id: 'lib_1',
      kind: 'sprite',
      name: 'One',
      width: 1,
      height: 1,
      pixels: Uint32Array.from([RED]),
      updatedAt: 10,
    })!;

    const renamed = renameLibraryItems([first], 'lib_1', '  Renamed  ', 20);
    expect(renamed.changed).toBe(true);
    expect(renamed.items[0].name).toBe('Renamed');
    expect(renamed.items[0].updatedAt).toBe(20);
    expect(first.name).toBe('One');

    const removed = removeLibraryItem(renamed.items, 'lib_1');
    expect(removed.changed).toBe(true);
    expect(removed.items).toHaveLength(0);
  });

  it('merges cross-tab changes without reverting newer local items', () => {
    const localOld = createLibraryItem({
      id: 'a',
      kind: 'sprite',
      name: 'Old A',
      width: 1,
      height: 1,
      pixels: Uint32Array.from([RED]),
      updatedAt: 10,
    })!;
    const localNew = createLibraryItem({
      id: 'b',
      kind: 'tile',
      name: 'New B',
      width: 1,
      height: 1,
      pixels: Uint32Array.from([BLUE]),
      updatedAt: 50,
    })!;
    const localDeleted = createLibraryItem({
      id: 'c',
      kind: 'sprite',
      name: 'Deleted C',
      width: 1,
      height: 1,
      pixels: Uint32Array.from([GREEN]),
      updatedAt: 20,
    })!;

    const incomingNewA = { ...localOld, name: 'New A', updatedAt: 30 };
    const incomingStaleB = { ...localNew, name: 'Stale B', updatedAt: 40 };

    const merged = mergeLibraryChanges([localOld, localNew, localDeleted], {
      upserted: [incomingNewA, incomingStaleB],
      removed: [{ id: 'c', deletedAt: 25 }],
    });

    expect(merged.changed).toBe(true);
    expect(merged.items.map((i) => `${i.id}:${i.name}`)).toEqual(['b:New B', 'a:New A']);
  });

  it('resolves edit vs delete conflicts using last-write-wins (delete wins ties)', () => {
    const item = createLibraryItem({
      id: 'sprite_1',
      kind: 'sprite',
      name: 'Renamed',
      width: 1,
      height: 1,
      pixels: Uint32Array.from([RED]),
      updatedAt: 300,
    })!;

    // Older remote delete loses to newer local rename.
    const keepRename = mergeLibraryChanges([item], {
      upserted: [],
      removed: [{ id: 'sprite_1', deletedAt: 200 }],
    });
    expect(keepRename.changed).toBe(false);
    expect(keepRename.items).toEqual([item]);

    // Tie: delete wins when deletedAt === updatedAt.
    const tieDelete = mergeLibraryChanges([item], {
      upserted: [],
      removed: [{ id: 'sprite_1', deletedAt: 300 }],
    });
    expect(tieDelete.changed).toBe(true);
    expect(tieDelete.items).toEqual([]);

    // Newer remote delete removes older local rename.
    const newerDelete = mergeLibraryChanges([item], {
      upserted: [],
      removed: [{ id: 'sprite_1', deletedAt: 400 }],
    });
    expect(newerDelete.changed).toBe(true);
    expect(newerDelete.items).toEqual([]);
  });

  it('accepts the canonical storage version on a live timestamp tie when content differs', () => {
    const local = createLibraryItem({
      id: 'sprite_tie',
      kind: 'sprite',
      name: 'Local Name',
      width: 1,
      height: 1,
      pixels: Uint32Array.from([RED]),
      updatedAt: 200,
    })!;

    // Identical item with the same timestamp is a no-op.
    const identical = mergeLibraryChanges([local], {
      upserted: [{ ...local, pixels: local.pixels.slice() }],
      removed: [],
    });
    expect(identical.changed).toBe(false);

    // Different content with the same timestamp adopts the canonical version from storage.
    const canonical = { ...local, name: 'Stored Name' };
    const adopted = mergeLibraryChanges([local], {
      upserted: [canonical],
      removed: [],
    });
    expect(adopted.changed).toBe(true);
    expect(adopted.items.map((i) => i.name)).toEqual(['Stored Name']);
  });
});

describe('editor library commands', () => {
  it('generates unique default names and reuses available numbers', () => {
    const editor = new Editor();

    editor.loadDocuments([
      (() => {
        const doc = createDocument('Art', 4, 4);
        doc.layers[0].pixels[0] = RED;
        return doc;
      })(),
    ]);

    // An existing name from another item type must not be duplicated.
    const customTile = editor.addLibraryItemFromLayer('tile', 0, 'Sprite 1');
    expect(customTile!.name).toBe('Sprite 1');

    const sprite1 = editor.addLibraryItemFromLayer('sprite', 0);
    expect(sprite1!.name).toBe('Sprite 2');

    const sprite2 = editor.addLibraryItemFromLayer('sprite', 0);
    expect(sprite2!.name).toBe('Sprite 3');

    const tile = editor.addLibraryItemFromLayer('tile', 0);
    expect(tile!.name).toBe('Tile 1');

    expect(editor.createComponent()).toBe(true);

    const component = editor.addLibraryItemFromComponent(0);
    expect(component!.name).toBe('Component 1');

    // Reuse the first available number after deletion.
    expect(editor.deleteLibraryItem(customTile!.id)).toBe(true);

    const reusedSprite = editor.addLibraryItemFromLayer('sprite', 0);
    expect(reusedSprite!.name).toBe('Sprite 1');

    const names = editor.getLibrary().map((item) => item.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('adds from selection, layer and component, renames, deletes and notifies persistence', () => {
    const editor = new Editor();
    const persist = vi.fn();
    editor.onLibraryPersist(persist);

    editor.loadDocuments([
      (() => {
        const doc = createDocument('Art', 4, 4);
        doc.layers[0].pixels[0] = RED;
        doc.layers[0].pixels[5] = BLUE;
        return doc;
      })(),
    ]);

    editor.selectAll();
    const sprite = editor.addLibraryItemFromSelection('sprite', 'Logo');
    expect(sprite).not.toBeNull();
    expect(sprite!.kind).toBe('sprite');
    expect(persist).toHaveBeenCalledTimes(1);

    const tile = editor.addLibraryItemFromLayer('tile', 0, 'Pattern');
    expect(tile).not.toBeNull();
    expect(tile!.kind).toBe('tile');
    expect(persist).toHaveBeenCalledTimes(2);

    expect(editor.createComponent()).toBe(true);
    const component = editor.addLibraryItemFromComponent(0, 'Chip');
    expect(component).not.toBeNull();
    expect(component!.kind).toBe('component');
    expect(persist).toHaveBeenCalledTimes(3);

    expect(editor.renameLibraryItem(sprite!.id, 'Logo v2')).toBe(true);
    expect(editor.getLibrary().find((i) => i.id === sprite!.id)?.name).toBe('Logo v2');
    expect(persist).toHaveBeenCalledTimes(4);

    expect(editor.deleteLibraryItem(tile!.id)).toBe(true);
    expect(editor.getLibrary().map((i) => i.id)).not.toContain(tile!.id);
    expect(persist).toHaveBeenCalledTimes(5);
  });

  it('keeps an unsaved local deletion tombstone when adopting older or tied remote updates', () => {
    const editor = new Editor();
    const original = createLibraryItem({
      id: 'lib_deleted',
      kind: 'sprite',
      name: 'Sprite',
      width: 1,
      height: 1,
      pixels: Uint32Array.from([RED]),
      updatedAt: 100,
    })!;

    editor.loadLibrary([original]);

    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(500);
    try {
      expect(editor.deleteLibraryItem('lib_deleted')).toBe(true);
    } finally {
      nowSpy.mockRestore();
    }

    expect(editor.getLibrary()).toEqual([]);
    expect(editor.getLibraryDeletions()).toEqual([{ id: 'lib_deleted', deletedAt: 500 }]);

    // Older remote version (400 < 500) must not resurrect the deleted item or clear the tombstone.
    editor.adoptLibraryChanges({
      upserted: [{ ...original, name: 'Older Remote', updatedAt: 400 }],
      removed: [],
    });
    expect(editor.getLibrary()).toEqual([]);
    expect(editor.getLibraryDeletions()).toEqual([{ id: 'lib_deleted', deletedAt: 500 }]);

    // Tie (500 === 500): delete still wins and tombstone stays intact.
    editor.adoptLibraryChanges({
      upserted: [{ ...original, name: 'Tied Remote', updatedAt: 500 }],
      removed: [],
    });
    expect(editor.getLibrary()).toEqual([]);
    expect(editor.getLibraryDeletions()).toEqual([{ id: 'lib_deleted', deletedAt: 500 }]);

    // Strictly newer remote version (600 > 500) is accepted and clears the tombstone.
    const newerRemote = { ...original, name: 'Newer Remote', updatedAt: 600 };
    editor.adoptLibraryChanges({
      upserted: [newerRemote],
      removed: [],
    });
    expect(editor.getLibrary().map((i) => i.name)).toEqual(['Newer Remote']);
    expect(editor.getLibraryDeletions()).toEqual([]);
  });
});

describe('library storage', () => {
  it('round-trips stored items and rejects corrupt entries defensively', () => {
    const item = createLibraryItem({
      id: 'lib_anim',
      kind: 'component',
      name: 'Pulse',
      width: 2,
      height: 1,
      pixels: Uint32Array.from([RED, BLUE]),
      frames: [
        { duration: 90, pixels: Uint32Array.from([RED, BLUE]) },
        { duration: 180, pixels: Uint32Array.from([BLUE, RED]) },
      ],
      updatedAt: 1234,
    })!;

    const stored = storeLibraryItem(item);
    const restored = readStoredLibraryItem(stored);

    expect(restored).not.toBeNull();
    expect(restored!.id).toBe('lib_anim');
    expect(restored!.kind).toBe('component');
    expect(restored!.name).toBe('Pulse');
    expect([...restored!.pixels]).toEqual([RED, BLUE]);
    expect(restored!.frames).toHaveLength(2);
    expect(restored!.frames![0].duration).toBe(90);
    expect(restored!.frames![1].duration).toBe(180);
    expect([...restored!.frames![1].pixels]).toEqual([BLUE, RED]);

    expect(readStoredLibraryItem(null)).toBeNull();
    expect(readStoredLibraryItem({ id: '', kind: 'sprite' })).toBeNull();
    expect(readStoredLibraryItem({ ...stored, kind: 'unknown' })).toBeNull();
    expect(readStoredLibraryItem({ ...stored, width: 0 })).toBeNull();
  });

  it('persists, deletes and syncs library items across tabs via IndexedDB', async () => {
    const factory = new IDBFactory();
    const tabA = new IndexedDbStorage(factory);
    const tabB = new IndexedDbStorage(factory);

    expect(await tabA.loadLibrary()).toEqual([]);
    expect(await tabB.loadLibrary()).toEqual([]);

    const sprite = createLibraryItem({
      id: 'lib_sprite',
      kind: 'sprite',
      name: 'Coin',
      width: 2,
      height: 1,
      pixels: Uint32Array.from([RED, GREEN]),
      updatedAt: 100,
    })!;

    await tabA.saveLibrary([sprite]);

    // Tab B sees the item added by Tab A.
    const added = await tabB.libraryChangedElsewhere();
    expect(added.removed).toEqual([]);
    expect(added.upserted).toHaveLength(1);
    expect(added.upserted[0].name).toBe('Coin');

    // No duplicate changes on repeated poll.
    expect(await tabB.libraryChangedElsewhere()).toEqual({ upserted: [], removed: [] });

    // Tab A renames the item; Tab B sees the update.
    const renamed = { ...sprite, name: 'Gold Coin', updatedAt: 200 };
    await tabA.saveLibrary([renamed]);
    const updated = await tabB.libraryChangedElsewhere();
    expect(updated.upserted.map((i) => i.name)).toEqual(['Gold Coin']);
    expect(updated.removed).toEqual([]);

    // Tab A removes the item; Tab B sees the deletion tombstone.
    await tabA.saveLibrary([], [{ id: 'lib_sprite', deletedAt: 300 }]);
    const deleted = await tabB.libraryChangedElsewhere();
    expect(deleted.upserted).toEqual([]);
    expect(deleted.removed).toEqual([{ id: 'lib_sprite', deletedAt: 300 }]);
  });

  it('resolves concurrent rename and delete across two tabs without losing newer edits or resurrecting deletes', async () => {
    const factory = new IDBFactory();
    const tabA = new IndexedDbStorage(factory);
    const tabB = new IndexedDbStorage(factory);

    const original = createLibraryItem({
      id: 'lib_conflict',
      kind: 'sprite',
      name: 'Sprite',
      width: 1,
      height: 1,
      pixels: Uint32Array.from([RED]),
      updatedAt: 100,
    })!;

    await tabA.saveLibrary([original]);
    expect(await tabB.loadLibrary()).toHaveLength(1);

    // Scenario 1: Tab A deletes at t=200; Tab B renames at t=300 (before flushing debounce).
    await tabA.saveLibrary([], [{ id: 'lib_conflict', deletedAt: 200 }]);
    const tabBRename = { ...original, name: 'Sprite Renamed', updatedAt: 300 };

    const changesOnB = await tabB.libraryChangedElsewhere();
    const mergedOnB = mergeLibraryChanges([tabBRename], changesOnB);
    expect(mergedOnB.changed).toBe(false);
    expect(mergedOnB.items.map((i) => i.name)).toEqual(['Sprite Renamed']);

    // When Tab B flushes its newer rename, it overwrites the older tombstone and Tab A adopts it.
    await tabB.saveLibrary(mergedOnB.items);
    const changesOnA = await tabA.libraryChangedElsewhere();
    expect(changesOnA.removed).toEqual([]);
    expect(changesOnA.upserted.map((i) => i.name)).toEqual(['Sprite Renamed']);

    // Scenario 2: Tab A deletes at t=500; Tab B flushes a stale rename from t=400.
    await tabA.saveLibrary([], [{ id: 'lib_conflict', deletedAt: 500 }]);
    const staleTabB = { ...original, name: 'Stale Rename', updatedAt: 400 };
    await tabB.saveLibrary([staleTabB]);

    // IndexedDB keeps the newer tombstone instead of resurrecting the deleted item.
    const tabC = new IndexedDbStorage(factory);
    expect(await tabC.loadLibrary()).toEqual([]);

    // On sync, Tab B drops the deleted item.
    const lateDeleteOnB = await tabB.libraryChangedElsewhere();
    expect(lateDeleteOnB.removed).toEqual([{ id: 'lib_conflict', deletedAt: 500 }]);
  });

  it('keeps the first committed write when two tabs rename in the same millisecond', async () => {
    const factory = new IDBFactory();
    const tabA = new IndexedDbStorage(factory);
    const tabB = new IndexedDbStorage(factory);

    const original = createLibraryItem({
      id: 'lib_tie',
      kind: 'sprite',
      name: 'Original',
      width: 1,
      height: 1,
      pixels: Uint32Array.from([RED]),
      updatedAt: 100,
    })!;

    await tabA.saveLibrary([original]);
    expect(await tabB.loadLibrary()).toHaveLength(1);

    // Both tabs rename in the exact same millisecond (updatedAt: 500).
    await tabA.saveLibrary([{ ...original, name: 'Tab A', updatedAt: 500 }]);
    await tabB.saveLibrary([{ ...original, name: 'Tab B', updatedAt: 500 }]);

    // IndexedDB keeps the first committed write ('Tab A').
    const tabC = new IndexedDbStorage(factory);
    expect((await tabC.loadLibrary()).map((i) => i.name)).toEqual(['Tab A']);

    // Because Tab B's losing write wasn't recorded in knownLibrary, Tab B adopts 'Tab A' on sync.
    const syncOnB = await tabB.libraryChangedElsewhere();
    expect(syncOnB.upserted.map((i) => i.name)).toEqual(['Tab A']);
    expect(syncOnB.removed).toEqual([]);

    // Editor B adopts the canonical version even though its local rename had the same timestamp.
    const editorB = new Editor();
    editorB.loadLibrary([{ ...original, name: 'Tab B', updatedAt: 500 }]);
    editorB.adoptLibraryChanges(syncOnB);
    expect(editorB.getLibrary().map((i) => i.name)).toEqual(['Tab A']);
  });
});
