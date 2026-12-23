// Which page is showing (landing page or editor) and the glue between the store's open
// project and the on-device project list (library.ts).

import { ref, watch } from 'vue';
import type { Project } from '../spec/types';
import { STORAGE_KEY, useProject } from '../store/project';
import { createLibrary, type KV } from './library';

const kv: KV = {
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => localStorage.setItem(k, v),
  removeItem: (k) => localStorage.removeItem(k),
};
export const library = createLibrary(kv, STORAGE_KEY);

/** The landing page shows on every visit; the editor opens a project from it */
export const view = ref<'home' | 'editor'>('home');

const isEmpty = (p: Project) => p.state.length === 0 && p.actions.length === 0 && p.screens.every((s) => s.root.children.length === 0);

/** Call once at startup: keeps the open project's library copy up to date */
export function syncLibrary() {
  const store = useProject();
  const cur = library.currentId.value;
  if (cur && !library.entries.value.some((e) => e.id === cur)) library.setCurrent(null);
  // projects made before the landing page existed live only in the autosave: list them
  if (!library.currentId.value && !isEmpty(store.project)) library.add(store.project);

  let timer: ReturnType<typeof setTimeout> | undefined;
  watch(() => store.project, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (view.value !== 'editor') return;
      if (library.currentId.value) library.save(store.project);
      else library.add(store.project);
    }, 400);
  }, { deep: true });
}

export function openFromLibrary(id: string): boolean {
  const p = library.read(id);
  if (!p) return false;
  library.setCurrent(id);
  useProject().openProject(p);
  view.value = 'editor';
  return true;
}

/** A new project (wizard, tour, import) goes into the list and opens in the editor */
export function startProject(p: Project) {
  library.add(p);
  useProject().openProject(p);
  view.value = 'editor';
}

export function goHome() {
  const store = useProject();
  // flush a pending autosave so the list shows the latest name and time
  const id = library.currentId.value;
  if (id && JSON.stringify(library.read(id)) !== JSON.stringify(store.project)) library.save(store.project);
  store.select(null);
  view.value = 'home';
}
