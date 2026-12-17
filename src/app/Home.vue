<script setup lang="ts">
// Landing page: the projects saved in this browser, plus ways to start a new one.
import { nextTick, ref } from 'vue';
import { TARGET_NAMES } from '../spec/validate';
import { useProject } from '../store/project';
import { startTour } from '../tour/state';
import { CHANNEL } from './channel';
import { ago, type LibraryEntry } from './library';
import { downloadProject, readProjectFile } from './openFile';
import { library, openFromLibrary, startProject } from './projects';
import { wizardOpen, wizardStart } from './ui';

const store = useProject();
const entries = library.entries;
const fileInput = ref<HTMLInputElement | null>(null);
const editing = ref<string | null>(null);
const draftName = ref('');
const note = ref('');

function newProject(mode: 'pick' | 'import') {
  wizardStart.value = mode;
  wizardOpen.value = true;
}
function open(e: LibraryEntry) {
  if (editing.value) return;
  if (!openFromLibrary(e.id)) note.value = `"${e.name}" couldn't be opened. Its saved copy is damaged or from a newer version of the builder.`;
}
async function startRename(e: LibraryEntry) {
  editing.value = e.id;
  draftName.value = e.name;
  await nextTick();
  (document.querySelector('.rename') as HTMLInputElement | null)?.select();
}
function commitRename(e: LibraryEntry) {
  const name = draftName.value.trim();
  editing.value = null;
  if (!name || name === e.name) return;
  if (e.id === library.currentId.value) {
    // the open project is the store's record: rename it there so the editor and autosave agree
    store.updateMeta({ name });
    library.save(store.project);
  } else library.rename(e.id, name);
}
function download(e: LibraryEntry) {
  const p = e.id === library.currentId.value ? store.project : library.read(e.id);
  if (p) downloadProject(p);
}
function remove(e: LibraryEntry) {
  if (!confirm(`Delete "${e.name}" from this browser? This can't be undone. Download it first if you might want it later.`)) return;
  library.remove(e.id);
}
async function onOpenFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const f = input.files?.[0];
  input.value = '';
  if (!f) return;
  const r = await readProjectFile(f);
  if (!r.ok) { note.value = r.message; return; }
  startProject(r.project);
}
</script>

<template>
  <div class="home">
    <header class="top">
      <span class="brand">TAK Plugin UI Builder</span>
      <span v-if="CHANNEL === 'dev'" class="devtag">DEV PREVIEW</span>
    </header>
    <main>
      <section class="hero">
        <h1>Your projects</h1>
        <div class="actions">
          <button class="primary" data-tour="home-new" @click="newProject('pick')">＋ New project</button>
          <button data-tour="home-import" @click="newProject('import')">⇪ Import an existing plugin</button>
          <button @click="fileInput?.click()">Open a file…</button>
          <input ref="fileInput" type="file" accept=".json,.zip,application/json,application/zip" hidden @change="onOpenFile" />
          <button class="ghost" @click="startTour('build')">Take the 2-minute tour</button>
        </div>
      </section>

      <p v-if="note" class="note">{{ note }} <button @click="note = ''">OK</button></p>

      <div v-if="!entries.length" class="empty">
        <p><b>No projects yet.</b> Start a new one, or bring in a plugin that's already built.</p>
      </div>
      <ul v-else class="list">
        <li v-for="e in entries" :key="e.id" class="row" :class="{ cur: e.id === library.currentId.value }" @click="open(e)">
          <div class="main">
            <input v-if="editing === e.id" v-model="draftName" class="rename" aria-label="Project name"
              @click.stop @keydown.enter="commitRename(e)" @keydown.esc="editing = null" @blur="commitRename(e)" />
            <b v-else class="name">{{ e.name || 'Untitled' }}</b>
            <span v-if="e.id === library.currentId.value" class="badge">Last opened</span>
            <div class="meta">
              <span v-for="t in e.targets" :key="t" class="chip">{{ TARGET_NAMES[t] }}</span>
              <span>{{ e.screens }} screen{{ e.screens === 1 ? '' : 's' }}</span>
              <span>· edited {{ ago(e.updatedAt) }}</span>
            </div>
          </div>
          <div class="btns" @click.stop>
            <button class="open" @click="open(e)">Open</button>
            <button title="Rename" @click="startRename(e)">Rename</button>
            <button title="Download as a .takui.json file" @click="download(e)">Download</button>
            <button class="danger" title="Delete from this browser" @click="remove(e)">Delete</button>
          </div>
        </li>
      </ul>

      <p class="privacy">🔒 Projects are kept only in this browser, on this device. Nothing is uploaded. Clearing your browser data removes them, so <b>Download</b> anything you want to keep or share.</p>
    </main>
  </div>
</template>

<style scoped>
.home { height: 100%; display: flex; flex-direction: column; overflow: auto; }
.top { display: flex; align-items: center; gap: 8px; padding: 10px 16px; border-bottom: 1px solid var(--line); background: var(--panel); }
.brand { font-weight: 700; font-size: 14px; }
.devtag { font-size: 10px; font-weight: 700; letter-spacing: .06em; color: #fff; background: #c2410c; border-radius: 4px; padding: 2px 6px; }
main { width: min(860px, 100%); margin: 0 auto; padding: 28px 16px; }
h1 { margin: 0 0 12px; font-size: 22px; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
button { font: inherit; font-size: 13px; padding: 7px 14px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); color: var(--fg); cursor: pointer; }
.primary { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
.ghost { border-color: transparent; background: none; color: var(--muted); }
.note { white-space: pre-wrap; background: color-mix(in srgb, var(--warn) 18%, var(--panel)); padding: 8px 12px; border-radius: 6px; font-size: 12px; }
.note button { padding: 2px 8px; font-size: 12px; margin-left: 6px; }
.empty { margin-top: 24px; padding: 28px; text-align: center; border: 2px dashed var(--line); border-radius: 10px; color: var(--muted); }
.list { list-style: none; margin: 22px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.row { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); cursor: pointer; }
.row:hover { border-color: var(--accent); }
.row.cur { box-shadow: inset 3px 0 0 var(--accent); }
.main { flex: 1; min-width: 0; }
.name { font-size: 15px; }
.rename { font: inherit; font-size: 15px; font-weight: 600; padding: 2px 6px; border: 1px solid var(--accent); border-radius: 5px; background: var(--bg); color: var(--fg); width: min(320px, 100%); }
.badge { margin-left: 8px; font-size: 10px; font-weight: 600; color: var(--accent); border: 1px solid var(--accent); border-radius: 8px; padding: 0 6px; vertical-align: 2px; }
.meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 4px; font-size: 12px; color: var(--muted); }
.chip { font-size: 11px; background: var(--bg); border: 1px solid var(--line); border-radius: 8px; padding: 0 6px; color: var(--fg); }
.btns { display: flex; gap: 4px; }
.btns button { font-size: 12px; padding: 5px 10px; }
.btns .open { border-color: var(--accent); color: var(--accent); font-weight: 600; }
.danger { color: var(--err); }
.privacy { margin-top: 22px; color: var(--muted); font-size: 12px; }
@media (max-width: 640px) { .row { flex-direction: column; align-items: stretch; } .btns { flex-wrap: wrap; } }
</style>
