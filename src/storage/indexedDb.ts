import type { BoardHistory } from '../engine/editor';
import { fileIdOf, type PixelDoc } from '../engine/document';
import type { LibraryChanges, LibraryDeletion, LibraryItem } from '../engine/library';
import { packHistories, unpackHistories, type StoredHistory } from './history';
import {
  readStoredLibraryItem,
  readStoredLibraryTombstone,
  storeLibraryItem,
  storeLibraryTombstone,
  type StoredLibraryRecord,
} from './library';
import {
  fromStored,
  readStoredFile,
  storeFile,
  type StorageAdapter,
  type StoredFile,
  type StoredWorkspace,
  type TrashedFile,
  type Workspace,
} from './workspace';

const DB_NAME = 'baipix';
/**
 * Version 1 kept the whole workspace as one record; version 2 keeps one record per board; version
 * 3 adds the deleted boards; version 4 adds the shared asset library.
 */
const DB_VERSION = 4;
/** Version 1's store: the workspace under `current`, the histories under `history`. */
const LEGACY_STORE = 'workspace';
const LEGACY_KEY = 'current';
/** One record per board, by its id. */
const FILES = 'files';
/** The rest of the workspace: the active board, the preferences, the UI settings. */
const META = 'meta';
const META_KEY = 'current';
/** One record per board's undo history, by its id. */
const HISTORIES = 'histories';
/** Deleted boards, by id, with when: a file deleted by mistake comes back from here, until deleted for good. */
const TRASH = 'trash';
/** Shared library items (sprites, tiles, components), one record per item by id. */
const LIBRARY = 'library';

interface Trashed {
  file: StoredFile;
  deletedAt: number;
}

interface Meta {
  activeId: string;
  preferences: Workspace['preferences'];
  ui: Workspace['ui'];
}

function openDb(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = factory.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const store of [LEGACY_STORE, FILES, META, HISTORIES, TRASH, LIBRARY])
        if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Runs `ops` in one transaction over `stores`, resolving once it's done. */
function transact<T>(
  db: IDBDatabase,
  stores: string[],
  mode: IDBTransactionMode,
  ops: (tx: IDBTransaction) => IDBRequest<T> | void,
): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const req = ops(tx);
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const all = <T>(store: IDBObjectStore) => store.getAll() as IDBRequest<T[]>;

/**
 * Local persistence in the browser. No size limit in practice, unlike localStorage.
 *
 * Each board is its own record, and a save only writes the boards that changed since this tab
 * loaded or saved them, and only removes the boards this tab removed: with Baipix open in two tabs,
 * neither can wipe what the other drew, which one record for the whole workspace let happen.
 * `changedElsewhere` gives the boards another tab added or changed, to show them here too.
 */
export class IndexedDbStorage implements StorageAdapter {
  private db: Promise<IDBDatabase> | null = null;
  /** The boards this tab holds, as last loaded or saved here: id → `updatedAt`. */
  private known = new Map<string, number>();
  private knownHistories = new Set<string>();
  /** The library items this tab holds, as last loaded or saved here: id → `updatedAt`. */
  private knownLibrary = new Map<string, number>();
  /** Deletion tombstones known to this tab: id → `deletedAt`. */
  private knownLibraryDeletions = new Map<string, number>();

  constructor(private readonly factory: IDBFactory = indexedDB) {}

  private connect(): Promise<IDBDatabase> {
    this.db ??= openDb(this.factory);
    return this.db;
  }

  async load(): Promise<Workspace | null> {
    const db = await this.connect();
    await this.migrate(db);
    const files =
      (await transact(db, [FILES], 'readonly', (tx) => all<StoredFile>(tx.objectStore(FILES)))) ?? [];
    const meta = await transact(
      db,
      [META],
      'readonly',
      (tx) => tx.objectStore(META).get(META_KEY) as IDBRequest<Meta | undefined>,
    );
    const workspace = fromStored({
      version: 1,
      files,
      activeId: meta?.activeId ?? '',
      preferences: meta?.preferences ?? {},
      ui: meta?.ui ?? {},
    });
    this.known.clear();
    for (const doc of workspace?.documents ?? []) this.known.set(doc.id, doc.updatedAt ?? 0);
    return workspace;
  }

  /**
   * A version 1 database: its one record becomes a record per board, and stays as a backup. Once
   * there's a version 2 record (the meta one, written by every save), it's done.
   */
  private async migrate(db: IDBDatabase): Promise<void> {
    const meta = await transact(db, [META], 'readonly', (tx) => tx.objectStore(META).get(META_KEY));
    if (meta) return;
    const legacy = await transact(
      db,
      [LEGACY_STORE],
      'readonly',
      (tx) => tx.objectStore(LEGACY_STORE).get(LEGACY_KEY) as IDBRequest<StoredWorkspace | undefined>,
    );
    if (!legacy?.files?.length) return;
    await transact(db, [FILES, META], 'readwrite', (tx) => {
      for (const f of legacy.files) if (f.id) tx.objectStore(FILES).put(f, f.id);
      const meta: Meta = {
        activeId: legacy.activeId,
        preferences: legacy.preferences ?? {},
        ui: legacy.ui ?? {},
      };
      tx.objectStore(META).put(meta, META_KEY);
    });
  }

  async save(workspace: Workspace): Promise<void> {
    const db = await this.connect();
    const ids = new Set(workspace.documents.map((d) => d.id));
    const changed = workspace.documents.filter((d) => this.known.get(d.id) !== (d.updatedAt ?? 0));
    const removed = [...this.known.keys()].filter((id) => !ids.has(id));
    const meta: Meta = { activeId: workspace.activeId, preferences: workspace.preferences, ui: workspace.ui };
    const deletedAt = Date.now();
    await transact(db, [FILES, META, TRASH], 'readwrite', (tx) => {
      const files = tx.objectStore(FILES);
      const trash = tx.objectStore(TRASH);

      for (const doc of changed) {
        files.put(storeFile(doc), doc.id);
        trash.delete(doc.id);
      }

      // A removed board goes to the trash, to come back if it was a mistake.
      for (const id of removed) {
        const req = files.get(id) as IDBRequest<StoredFile | undefined>;
        req.onsuccess = () => {
          // The blank starter is an editor placeholder, not a user file to recover.
          if (req.result && !req.result.board?.empty) {
            trash.put({ file: req.result, deletedAt } satisfies Trashed, id);
          }
          files.delete(id);
        };
      }
      tx.objectStore(META).put(meta, META_KEY);
    });
    for (const doc of changed) this.known.set(doc.id, doc.updatedAt ?? 0);
    for (const id of removed) this.known.delete(id);
  }

  /**
   * The boards another tab added or changed since this one loaded or saved them (never the ones
   * this tab changed itself). They count as known from then on.
   */
  async changedElsewhere(): Promise<PixelDoc[]> {
    const db = await this.connect();
    const files =
      (await transact(db, [FILES], 'readonly', (tx) => all<StoredFile>(tx.objectStore(FILES)))) ?? [];
    const docs: PixelDoc[] = [];
    for (const f of files) {
      if (!f.id) continue;
      const known = this.known.get(f.id);
      const at = typeof f.updatedAt === 'number' ? f.updatedAt : 0;
      if (known !== undefined && known >= at) continue;
      const doc = readStoredFile(f);
      if (!doc) continue;
      this.known.set(doc.id, doc.updatedAt ?? 0);
      docs.push(doc);
    }
    return docs;
  }

  /** The deleted files, newest first. They stay until deleted for good (`discardTrashed`). */
  async listTrash(): Promise<TrashedFile[]> {
    const db = await this.connect();
    const entries =
      (await transact(db, [TRASH], 'readonly', (tx) => all<Trashed>(tx.objectStore(TRASH)))) ?? [];
    const files = new Map<string, TrashedFile>();
    for (const { file, deletedAt } of entries) {
      const doc = readStoredFile(file);
      if (!doc) continue;
      const id = fileIdOf(doc);
      const known = files.get(id);
      if (known) {
        known.boards.push(doc);
        known.deletedAt = Math.max(known.deletedAt, deletedAt);
      } else files.set(id, { id, name: doc.board?.fileName ?? doc.name, deletedAt, boards: [doc] });
    }
    return [...files.values()].sort((a, b) => b.deletedAt - a.deletedAt);
  }

  /**
   * Restores one trashed file through the batch operation. */
  restoreTrashed(fileId: string): Promise<PixelDoc[]> {
    return this.restoreTrashedFiles([fileId]);
  }

  /**
   * Permanently deletes one trashed file through the batch operation.
   */
  discardTrashed(fileId: string): Promise<void> {
    return this.discardTrashedFiles([fileId]);
  }

  /**
   * Restores several trashed files, including all their boards, in one transaction.
   */
  async restoreTrashedFiles(fileIds: string[]): Promise<PixelDoc[]> {
    const wanted = new Set(fileIds);
    const trashed = (await this.listTrash()).filter((file) => wanted.has(file.id));

    if (trashed.length === 0) {
      return [];
    }

    const db = await this.connect();

    await transact(db, [FILES, TRASH], 'readwrite', (tx) => {
      const files = tx.objectStore(FILES);
      const trash = tx.objectStore(TRASH);

      for (const { boards } of trashed) {
        for (const doc of boards) {
          files.put(storeFile(doc), doc.id);
          trash.delete(doc.id);
        }
      }
    });

    const boards = trashed.flatMap((file) => file.boards);

    for (const doc of boards) {
      this.known.set(doc.id, doc.updatedAt ?? 0);
    }

    return boards;
  }

  /**
   * Permanently deletes several trashed files, including all their boards, in one transaction.
   */
  async discardTrashedFiles(fileIds: string[]): Promise<void> {
    const wanted = new Set(fileIds);
    const trashed = (await this.listTrash()).filter((file) => wanted.has(file.id));

    if (trashed.length === 0) {
      return;
    }

    const db = await this.connect();

    await transact(db, [TRASH], 'readwrite', (tx) => {
      const trash = tx.objectStore(TRASH);

      for (const { boards } of trashed) {
        for (const doc of boards) {
          trash.delete(doc.id);
        }
      }
    });
  }

  async loadHistory(): Promise<BoardHistory[]> {
    const db = await this.connect();
    const stored =
      (await transact(db, [HISTORIES], 'readonly', (tx) => all<StoredHistory>(tx.objectStore(HISTORIES)))) ??
      [];
    const histories = stored.flatMap((h) => unpackHistories(h));
    this.knownHistories = new Set(histories.map((h) => h.id));
    return histories;
  }

  /** Each board's history as its own record; a board gone from `histories` loses its record. */
  async saveHistory(histories: BoardHistory[]): Promise<void> {
    const db = await this.connect();
    const ids = new Set(histories.map((h) => h.id));
    const removed = [...this.knownHistories].filter((id) => !ids.has(id));
    await transact(db, [HISTORIES], 'readwrite', (tx) => {
      const store = tx.objectStore(HISTORIES);
      for (const h of histories) store.put(packHistories([h]), h.id);
      for (const id of removed) store.delete(id);
    });
    this.knownHistories = ids;
  }

  /** Loads the shared library, newest first, skipping tombstones and any unreadable record. */
  async loadLibrary(): Promise<LibraryItem[]> {
    const db = await this.connect();

    const stored = await transact(db, [LIBRARY], 'readonly', (tx) => {
      const store = tx.objectStore(LIBRARY);

      return all<StoredLibraryRecord>(store);
    });

    const items: LibraryItem[] = [];

    // Rebuild the index of known live items and deletion tombstones
    this.knownLibrary.clear();
    this.knownLibraryDeletions.clear();

    for (const record of stored ?? []) {
      const tombstone = readStoredLibraryTombstone(record);
      if (tombstone) {
        this.knownLibraryDeletions.set(tombstone.id, tombstone.deletedAt);
        continue;
      }

      const item = readStoredLibraryItem(record);
      if (!item) continue;

      items.push(item);
      this.knownLibrary.set(item.id, item.updatedAt);
    }

    // Newest first
    items.sort((a, b) => b.updatedAt - a.updatedAt);

    return items;
  }

  /**
   * Writes only changed library items and records timestamped tombstones for deletions, using
   * last-write-wins inside the transaction so a delayed flush never resurrects a newer delete
   * or erases a newer edit from another tab.
   */
  async saveLibrary(items: LibraryItem[], deletions: LibraryDeletion[] = []): Promise<void> {
    const db = await this.connect();

    const currentIds = new Set(items.map((item) => item.id));
    const changedItems = items.filter((item) => this.knownLibrary.get(item.id) !== item.updatedAt);

    const deletionMap = new Map<string, number>();
    for (const deletion of deletions) {
      if (currentIds.has(deletion.id)) continue;
      const prev = deletionMap.get(deletion.id) ?? -Infinity;
      deletionMap.set(deletion.id, Math.max(prev, deletion.deletedAt));
    }

    const now = Date.now();
    for (const [id, knownUpdatedAt] of this.knownLibrary) {
      if (currentIds.has(id) || deletionMap.has(id)) continue;
      deletionMap.set(id, Math.max(now, knownUpdatedAt + 1));
    }

    const deletionsToWrite: LibraryDeletion[] = Array.from(deletionMap, ([id, deletedAt]) => ({
      id,
      deletedAt,
    })).filter((d) => (this.knownLibraryDeletions.get(d.id) ?? -Infinity) < d.deletedAt);

    const hasNothingToSave = !changedItems.length && !deletionsToWrite.length;
    if (hasNothingToSave) return;

    const writtenItems: LibraryItem[] = [];
    const writtenDeletions: LibraryDeletion[] = [];

    await transact(db, [LIBRARY], 'readwrite', (tx) => {
      const store = tx.objectStore(LIBRARY);

      for (const item of changedItems) {
        const req = store.get(item.id) as IDBRequest<StoredLibraryRecord | undefined>;
        req.onsuccess = () => {
          const existing = req.result;
          const tombstone = readStoredLibraryTombstone(existing);
          if (tombstone && tombstone.deletedAt >= item.updatedAt) return;

          // On a live-vs-live timestamp tie, keep the first committed write so all tabs converge.
          const live = readStoredLibraryItem(existing);
          if (live && live.updatedAt >= item.updatedAt) return;

          store.put(storeLibraryItem(item), item.id);
          writtenItems.push(item);
        };
      }

      for (const deletion of deletionsToWrite) {
        const req = store.get(deletion.id) as IDBRequest<StoredLibraryRecord | undefined>;
        req.onsuccess = () => {
          const existing = req.result;
          const live = readStoredLibraryItem(existing);
          if (live && live.updatedAt > deletion.deletedAt) return;

          const tombstone = readStoredLibraryTombstone(existing);
          if (tombstone && tombstone.deletedAt >= deletion.deletedAt) return;

          store.put(storeLibraryTombstone(deletion), deletion.id);
          writtenDeletions.push(deletion);
        };
      }
    });

    for (const item of writtenItems) {
      this.knownLibrary.set(item.id, item.updatedAt);
      this.knownLibraryDeletions.delete(item.id);
    }

    for (const deletion of writtenDeletions) {
      this.knownLibrary.delete(deletion.id);
      this.knownLibraryDeletions.set(deletion.id, deletion.deletedAt);
    }
  }

  /** Reports library items added, updated or removed by another tab since this tab loaded or saved them. */
  async libraryChangedElsewhere(): Promise<LibraryChanges> {
    const db = await this.connect();

    const stored = await transact(db, [LIBRARY], 'readonly', (tx) => {
      const store = tx.objectStore(LIBRARY);

      return all<StoredLibraryRecord>(store);
    });

    const upserted: LibraryItem[] = [];
    const removed: LibraryDeletion[] = [];

    for (const record of stored ?? []) {
      const tombstone = readStoredLibraryTombstone(record);
      if (tombstone) {
        const knownDeletedAt = this.knownLibraryDeletions.get(tombstone.id);
        if (knownDeletedAt !== undefined && knownDeletedAt >= tombstone.deletedAt) continue;

        const knownUpdatedAt = this.knownLibrary.get(tombstone.id);
        if (knownUpdatedAt !== undefined && knownUpdatedAt > tombstone.deletedAt) continue;

        this.knownLibrary.delete(tombstone.id);
        this.knownLibraryDeletions.set(tombstone.id, tombstone.deletedAt);
        removed.push(tombstone);
        continue;
      }

      const item = readStoredLibraryItem(record);
      if (!item) continue;

      const knownUpdatedAt = this.knownLibrary.get(item.id);
      if (knownUpdatedAt !== undefined && knownUpdatedAt >= item.updatedAt) continue;

      const knownDeletedAt = this.knownLibraryDeletions.get(item.id);
      if (knownDeletedAt !== undefined && knownDeletedAt >= item.updatedAt) continue;

      this.knownLibraryDeletions.delete(item.id);
      this.knownLibrary.set(item.id, item.updatedAt);
      upserted.push(item);
    }

    return { upserted, removed };
  }
}
