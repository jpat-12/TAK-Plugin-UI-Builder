// The project list on the landing page. Every project lives only in this browser's
// localStorage (static site, PLAN.md D6): nothing is sent anywhere. "Save file" is still the
// real save, because clearing browser data wipes this list.
//
// Layout, all under the channel's autosave key so the dev preview keeps its own list:
//   <key>:lib          index: LibraryEntry[]
//   <key>:lib:<id>     one project's JSON
//   <key>:current      id of the project open in the editor
// The store keeps autosaving the open project under <key> itself, as it always has; the
// library copies it into its own slot. The library never edits a project, it only stores
// snapshots of the store's one record (one-store rule).

import { ref } from 'vue';
import { loadProject } from '../spec/load';
import type { Project, Target } from '../spec/types';

export interface LibraryEntry {
  id: string;
  name: string;
  targets: Target[];
  screens: number;
  /** ms since epoch */
  updatedAt: number;
}

/** Storage access is injectable so tests can use a plain Map */
export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function createLibrary(kv: KV, baseKey: string) {
  const IDX = `${baseKey}:lib`;
  const CUR = `${baseKey}:current`;
  const slot = (id: string) => `${IDX}:${id}`;

  const safe = <T>(f: () => T, fallback: T): T => { try { return f(); } catch { return fallback; } };
  const readIndex = (): LibraryEntry[] => safe(() => {
    const v = JSON.parse(kv.getItem(IDX) ?? '[]');
    return Array.isArray(v) ? (v as LibraryEntry[]) : [];
  }, []);

  const entries = ref<LibraryEntry[]>(sorted(readIndex()));
  const currentId = ref<string | null>(safe(() => kv.getItem(CUR), null));

  function writeIndex(list: LibraryEntry[]) {
    entries.value = sorted(list);
    safe(() => kv.setItem(IDX, JSON.stringify(entries.value)), undefined);
  }
  function setCurrent(id: string | null) {
    currentId.value = id;
    safe(() => (id ? kv.setItem(CUR, id) : kv.removeItem(CUR)), undefined);
  }
  function newId(): string {
    const taken = new Set(entries.value.map((e) => e.id));
    for (;;) {
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      if (!taken.has(id)) return id;
    }
  }

  /** Store a snapshot of `p` under `id` (default: the open project), creating the entry if needed */
  function save(p: Project, id = currentId.value ?? undefined, now = Date.now()): string {
    const key = id ?? newId();
    safe(() => kv.setItem(slot(key), JSON.stringify(p)), undefined);
    const entry: LibraryEntry = { id: key, name: p.meta.name, targets: [...p.meta.targets], screens: p.screens.length, updatedAt: now };
    writeIndex([...entries.value.filter((e) => e.id !== key), entry]);
    return key;
  }

  /** A new project becomes the open one */
  function add(p: Project, now = Date.now()): string {
    const id = save(p, newId(), now);
    setCurrent(id);
    return id;
  }

  /** The stored project, or undefined if it's missing or no longer opens */
  function read(id: string): Project | undefined {
    const raw = safe(() => kv.getItem(slot(id)), null);
    if (!raw) return undefined;
    const r = loadProject(raw);
    return r.ok ? r.project : undefined;
  }

  function remove(id: string) {
    safe(() => kv.removeItem(slot(id)), undefined);
    writeIndex(entries.value.filter((e) => e.id !== id));
    if (currentId.value === id) setCurrent(null);
  }

  /** Rename a stored project that isn't open (the open one is renamed through the store) */
  function rename(id: string, name: string) {
    const p = read(id);
    if (!p || !name.trim()) return;
    const old = p.meta.name;
    p.meta.name = name.trim();
    for (const s of p.screens) if (s.title === old) s.title = p.meta.name;
    if (p.entry.label === old) p.entry.label = p.meta.name;
    const at = entries.value.find((e) => e.id === id)?.updatedAt;
    save(p, id, at);
  }

  return { entries, currentId, setCurrent, save, add, read, remove, rename };
}

function sorted(list: LibraryEntry[]) {
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

/** "3 min ago", "yesterday", "12 Mar" */
export function ago(t: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 172800) return 'yesterday';
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: now - t > 300 * 86400000 ? 'numeric' : undefined });
}
