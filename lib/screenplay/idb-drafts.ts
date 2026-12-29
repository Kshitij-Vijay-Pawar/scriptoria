import type { JSONContent } from "@tiptap/react";

const DB_NAME = "scriptoria-drafts-v1";
const STORE_NAME = "drafts";

export interface LocalDraft {
  id: string;
  title: string;
  author: string;
  logline: string;
  content: JSONContent;
  version: number;
  savedAt: string;
}

function openDraftDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalDraft(draft: LocalDraft): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openDraftDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(draft);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadLocalDraft(id: string): Promise<LocalDraft | null> {
  if (typeof indexedDB === "undefined") return null;
  const db = await openDraftDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve((req.result as LocalDraft) ?? null);
    req.onerror = () => reject(req.error);
  });
}
