import type { EditorState } from './editorState';

export interface StoredProject {
  editor: EditorState;
  image: Blob;
}

const DB_NAME = 'zer0lab';
const DB_VERSION = 1;
const STATE_STORE = 'state';
const IMAGE_STORE = 'image';
const KEY = 'current';
const SCHEMA = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB non disponibile'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE);
      if (!db.objectStoreNames.contains(IMAGE_STORE)) db.createObjectStore(IMAGE_STORE);
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
}

function getDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = openDb().catch((e) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

async function put(store: string, value: unknown): Promise<void> {
  const db = await getDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(value, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('transazione annullata'));
  });
}

async function get<T>(store: string): Promise<T | null> {
  const db = await getDb();
  return new Promise<T | null>((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(KEY);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveEditorState(editor: EditorState): Promise<void> {
  await put(STATE_STORE, { schema: SCHEMA, savedAt: Date.now(), editor });
}

export async function saveProjectImage(image: Blob): Promise<void> {
  await put(IMAGE_STORE, image);
}

export async function loadProject(): Promise<StoredProject | null> {
  const state = await get<{ schema: number; editor: EditorState }>(STATE_STORE);
  const image = await get<Blob>(IMAGE_STORE);
  if (!state || state.schema !== SCHEMA || !image) return null;
  return { editor: state.editor, image };
}

export async function clearProject(): Promise<void> {
  const db = await getDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STATE_STORE, IMAGE_STORE], 'readwrite');
    tx.objectStore(STATE_STORE).delete(KEY);
    tx.objectStore(IMAGE_STORE).delete(KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
