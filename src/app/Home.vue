<script setup lang="ts">
// Landing page: the projects saved in this browser, plus ways to start a new one.
import { computed, nextTick, ref } from 'vue';
import { TARGET_NAMES } from '../spec/validate';
import { useProject } from '../store/project';
import { startTour } from '../tour/state';
import { CHANNEL } from './channel';
import { EDITION } from '../export/edition';
import { ago, type LibraryEntry } from './library';
import { downloadProject, readProjectFile } from './openFile';
import { library, openFromLibrary, startProject } from './projects';
import { wizardOpen, wizardStart } from './ui';
import Icon from './Icon.vue';
import Thumb from '../skins/Thumb.vue';
import type { Project } from '../spec/types';

const store = useProject();
const entries = library.entries;
const fileInput = ref<HTMLInputElement | null>(null);
const editing = ref<string | null>(null);
const draftName = ref('');
const note = ref('');

/** each project's first screen, for its picture. A saved copy that no longer opens just gets no picture. */
const pictures = computed(() => {
  const out: Record<string, Project | undefined> = {};
  for (const e of entries.value) out[e.id] = library.read(e.id);
  return out;
});
const targetsOf = (e: LibraryEntry) => e.targets.map((t) => TARGET_NAMES[t]).join(', ');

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
    <!-- laid out like a printed map: the margin explains the sheet, the projects sit on the map -->
    <aside class="margin">
      <div>
        <h1>TAK Plugin UI Builder</h1>
        <span v-if="CHANNEL === 'dev'" class="devtag">Dev preview</span>
        <span v-if="EDITION === 'mil'" class="devtag mil">MIL edition</span>
        <p class="lead">Draw the screens of a TAK plugin by dragging parts into place. Then hand the design to a developer or a coding agent to build<template v-if="EDITION === 'mil'"> and sign for the MIL edition of TAK</template>.</p>
      </div>
      <div class="actions">
        <button class="primary" data-tour="home-new" @click="newProject('pick')"><Icon name="plus" />New project</button>
        <button data-tour="home-import" @click="newProject('import')"><Icon name="upload" />Import an existing plugin</button>
        <button @click="fileInput?.click()"><Icon name="folder" />Open a file…</button>
        <input ref="fileInput" type="file" accept=".json,.zip,application/json,application/zip" hidden @change="onOpenFile" />
        <button class="link" @click="startTour('build')">Take the 2-minute tour</button>
      </div>
      <p class="privacy"><b>Your projects stay in this browser.</b> Nothing is uploaded. Clearing your browser data removes them, so download anything you want to keep or share.</p>
    </aside>

    <main>
      <p v-if="note" class="note" role="alert">{{ note }} <button @click="note = ''">OK</button></p>

      <div v-if="!entries.length" class="empty">
        <h2>No projects yet</h2>
        <p>Start with a blank screen or a ready-made one, such as a team status board.</p>
        <button class="primary" @click="newProject('pick')">Choose a starting point</button>
      </div>
      <template v-else>
        <h2 class="plate">Your projects</h2>
        <ul class="list">
          <li v-for="e in entries" :key="e.id" class="row" :class="{ cur: e.id === library.currentId.value }" @click="open(e)">
            <Thumb v-if="pictures[e.id]" :project="pictures[e.id]!" />
            <span v-else class="nopic">No preview</span>
            <div class="about">
              <input v-if="editing === e.id" v-model="draftName" class="rename" aria-label="Project name"
                @click.stop @keydown.enter="commitRename(e)" @keydown.esc="editing = null" @blur="commitRename(e)" />
              <button v-else class="name" @click.stop="open(e)">{{ e.name || 'Untitled' }}</button>
              <p>{{ targetsOf(e) }}</p>
              <p>{{ e.screens }} screen{{ e.screens === 1 ? '' : 's' }}, {{ e.id === library.currentId.value ? 'last opened' : 'edited' }} {{ ago(e.updatedAt) }}</p>
            </div>
            <div class="btns" @click.stop>
              <button class="quiet" @click="startRename(e)">Rename</button>
              <button class="quiet" title="Download as a .takui.json file" @click="download(e)">Download</button>
              <button class="quiet danger" title="Delete from this browser" @click="remove(e)">Delete</button>
            </div>
          </li>
        </ul>
      </template>
    </main>
  </div>
</template>

<style scoped>
.home { height: 100%; display: grid; grid-template-columns: 340px minmax(0, 1fr); }
.margin { display: flex; flex-direction: column; gap: 28px; padding: 40px 32px 28px; overflow: auto; }
.lead { margin: 14px 0 0; font-size: 16px; line-height: 1.45; }
.devtag { display: inline-block; margin-top: 10px; font-weight: 650; color: var(--mark-fg); background: var(--mark); border-radius: 3px; padding: 1px 7px; }
.mil { color: var(--accent-fg); background: var(--accent); }
.devtag + .mil { margin-left: 6px; }
.actions { display: flex; flex-direction: column; gap: 8px; }
.actions button:not(.link) { justify-content: flex-start; gap: 10px; padding: 10px 14px; font-size: 15px; }
.actions .link { align-self: flex-start; margin-top: 6px; font-size: 15px; }
.privacy { margin: auto 0 0; color: var(--muted); }
.privacy b { display: block; color: var(--fg); }

main { overflow: auto; padding: 40px; background: var(--stage) var(--contours) center; border-left: 1px solid var(--line); }
.plate { width: fit-content; margin: 0 0 18px; padding: 6px 14px 7px; background: var(--panel); border-radius: 3px; }
.note { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 18px; padding: 10px 14px; background: var(--panel); border-left: 4px solid var(--err); white-space: pre-wrap; }
.empty { max-width: 400px; padding: 26px 28px 28px; background: var(--panel); border-radius: 4px; }
.empty p { margin: 8px 0 18px; font-size: 15px; }
.list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 24px; }
/* the frame around each picture is the margin of its own little sheet */
.row { display: flex; flex-direction: column; max-width: 400px; padding: 8px; background: var(--panel); border-radius: 4px; cursor: pointer; outline: 2px solid transparent; }
.row:hover { outline-color: var(--accent); }
.nopic { display: grid; place-items: center; aspect-ratio: 4 / 3; background: var(--bg); color: var(--muted); border-radius: 3px; }
.about { flex: 1; padding: 10px 6px 4px; }
.about p { margin: 1px 0 0; color: var(--muted); }
.name { padding: 0; border: 0; background: none !important; font: 650 18px/1.25 var(--display); text-align: left; }
.rename { font: 650 16px/1.25 var(--display); }
.btns { display: flex; margin-left: -4px; }
.btns button { padding: 5px 9px; }
@media (max-width: 760px) {
  .home { display: block; overflow: auto; }
  .margin { padding: 26px 18px 22px; gap: 20px; }
  .margin h1 { font-size: 30px; }
  main { padding: 22px 18px; border: 0; }
}
</style>
