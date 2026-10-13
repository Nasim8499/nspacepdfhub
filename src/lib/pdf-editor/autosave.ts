import type { PageState } from "./types";

// Browser-local autosave of the open PDF + edits. Survives reloads and new sessions on this device.
export type SavedSession = { id: "current"; fileName: string; bytes: ArrayBuffer; pages: PageState[]; current: number; savedAt: string };
const DB = "studio-pdf-sessions";
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("sessions")) req.result.createObjectStore("sessions", { keyPath: "id" }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction("sessions", mode);
    const r = fn(t.objectStore("sessions"));
    t.oncomplete = () => { db.close(); resolve(r.result as T); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}
export const loadSession = () => run<SavedSession | undefined>("readonly", (s) => s.get("current"));
export const saveSession = (s: Omit<SavedSession, "id" | "savedAt">) => run("readwrite", (st) => st.put({ ...s, id: "current", savedAt: new Date().toISOString() }));
export const clearSession = () => run("readwrite", (s) => s.delete("current"));
