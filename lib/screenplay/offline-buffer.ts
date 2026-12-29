import type { JSONContent } from "@tiptap/react";

const DB_NAME = "scriptoria-scene-buffer-v1";
const STORE_NAME = "scene_drafts";

export interface OfflineSceneDraft {
  sceneId: string;
  baseVersion: number;
  heading: string;
  screenplayBlocks: JSONContent;
  savedAt: string;
  synced: boolean;
}

const memoryFallback = new Map<string, OfflineSceneDraft>();

function hasIndexedDb(): boolean {
  return typeof indexedDB !== "undefined";
}

function openBufferDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "sceneId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineSceneDraft(
  draft: OfflineSceneDraft,
): Promise<void> {
  if (!hasIndexedDb()) {
    memoryFallback.set(draft.sceneId, draft);
    return;
  }
  const db = await openBufferDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(draft);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadOfflineSceneDraft(
  sceneId: string,
): Promise<OfflineSceneDraft | null> {
  if (!hasIndexedDb()) {
    return memoryFallback.get(sceneId) ?? null;
  }
  const db = await openBufferDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(sceneId);
    req.onsuccess = () => resolve((req.result as OfflineSceneDraft) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function clearOfflineSceneDraft(sceneId: string): Promise<void> {
  if (!hasIndexedDb()) {
    memoryFallback.delete(sceneId);
    return;
  }
  const db = await openBufferDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(sceneId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
