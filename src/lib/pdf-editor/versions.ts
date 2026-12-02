import type { PageState } from "./types";

// Browser-local version history for the open PDF. Nothing leaves the device.
export type PdfVersion = {
  id: string;
  fileName: string;
  createdAt: string;
  changeCount: number;
  pages: PageState[];
  current: number;
  label: string;
};

const DB = "studio-pdf-versions";
const STORE = "versions";
const KEEP = 40;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        const store = req.result.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); resolve(r.result as T); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}

const countChanges = (pages: PageState[]) => pages.reduce((n, p) => n + p.annotations.length, 0);

export function describeChanges(pages: PageState[]): string {
  const edits = countChanges(pages);
  return edits === 0 ? "no edits" : `${edits} edit${edits === 1 ? "" : "s"}`;
}

export async function saveVersion(input: { fileName: string; pages: PageState[]; current: number }): Promise<PdfVersion> {
  const version: PdfVersion = {
    id: crypto.randomUUID(),
    fileName: input.fileName,
    createdAt: new Date().toISOString(),
    changeCount: countChanges(input.pages),
    pages: input.pages.map((p) => ({ ...p, annotations: p.annotations.map((a) => ({ ...a })) })),
    current: input.current,
    label: describeChanges(input.pages),
  };
  await run("readwrite", (s) => s.put(version));
  await trim();
  return version;
}

export async function listVersions(): Promise<PdfVersion[]> {
  const all = await run<PdfVersion[]>("readonly", (s) => s.getAll());
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const getVersion = (id: string) => run<PdfVersion | undefined>("readonly", (s) => s.get(id));
export const deleteVersion = (id: string) => run("readwrite", (s) => s.delete(id));

export async function clearVersions(): Promise<void> {
  const all = await listVersions();
  await Promise.all(all.map((v) => deleteVersion(v.id)));
}

async function trim(): Promise<void> {
  const all = await listVersions();
  if (all.length <= KEEP) return;
  await Promise.all(all.slice(KEEP).map((v) => deleteVersion(v.id)));
}
