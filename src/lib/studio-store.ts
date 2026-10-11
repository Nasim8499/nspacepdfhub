import type { SkillProfile, StudioFile } from "./studio-types";
import { builtInSkills } from "./studio-types";

// Local-only document library (IndexedDB). Never stores credentials.
const DB = "studio-library";
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const r = fn(db.transaction("files", mode).objectStore("files"));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export type LibraryItem = StudioFile & { addedAt: string };
export const listLibrary = async () => (await tx<LibraryItem[]>("readonly", (s) => s.getAll() as IDBRequest<LibraryItem[]>)).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
export const getLibraryItem = (id: string) => tx<LibraryItem | undefined>("readonly", (s) => s.get(id) as IDBRequest<LibraryItem | undefined>);
export const putLibraryItem = (f: LibraryItem) => tx("readwrite", (s) => s.put(f));
export const deleteLibraryItem = (id: string) => tx("readwrite", (s) => s.delete(id));
export function libraryItemToFile(item: LibraryItem): File {
  const [head, b64] = (item.dataUrl || "").split(",");
  const bin = atob(b64 || "");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], item.name, { type: head?.match(/data:([^;]+)/)?.[1] || item.mime });
}

// Skills: reusable instructions (non-sensitive), kept on this device.
const SKILLS = "studio-skills-v1";
export function loadSkills(): SkillProfile[] {
  try {
    const saved = JSON.parse(localStorage.getItem(SKILLS) || "null") as SkillProfile[] | null;
    if (!saved) return builtInSkills;
    const custom = saved.filter((s) => s.custom);
    return [...builtInSkills.map((b) => ({ ...b, enabled: saved.find((s) => s.id === b.id)?.enabled ?? b.enabled })), ...custom];
  } catch { return builtInSkills; }
}
export const saveSkills = (s: SkillProfile[]) => localStorage.setItem(SKILLS, JSON.stringify(s));

// Provider choice only (no keys). Keys live in server-side secrets.
export type ProviderId = "lovable" | "gemini" | "custom";
const PROVIDER = "studio-provider-v1";
export const loadProvider = (): ProviderId => (localStorage.getItem(PROVIDER) as ProviderId) || "lovable";
export const saveProvider = (p: ProviderId) => localStorage.setItem(PROVIDER, p);
