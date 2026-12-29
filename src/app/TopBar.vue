<script setup lang="ts">
// Project file operations. "Save" = download a .takui.json: localStorage autosave is only
// this browser's scratch copy (static site, PLAN.md D6), the file is the real save.
import { ref } from 'vue';
import { useProject } from '../store/project';
import { buildOpen, draftOpen, signals, wizardOpen } from './ui';
import { startTour } from '../tour/state';
import { exportOpen } from '../export/state';
import { CHANNEL } from './channel';
import { EDITION } from '../export/edition';
import { downloadProject, readProjectFile } from './openFile';
import { goHome, startProject } from './projects';
import Icon from './Icon.vue';

const store = useProject();
const fileInput = ref<HTMLInputElement | null>(null);
/** An opened file becomes a new entry in the project list; the one you were editing stays there */
async function onOpen(e: Event) {
  const input = e.target as HTMLInputElement;
  const f = input.files?.[0];
  input.value = '';
  if (!f) return;
  const r = await readProjectFile(f);
  if (!r.ok) return alert(r.message);
  startProject(r.project);
}
function onSave() {
  downloadProject(store.project);
  signals.value.saved = true;
}
</script>

<template>
  <header class="top">
    <button class="quiet home" title="All your projects" @click="goHome"><Icon name="back" />Projects</button>
    <strong class="name">{{ store.project.meta.name || 'Untitled' }}</strong>
    <span class="ver">{{ store.project.meta.version }}</span>
    <span v-if="CHANNEL === 'dev'" class="devtag" title="Preview of upcoming features. Projects here are kept separate from the live site; use Save file to keep anything important.">Dev preview</span>
    <span v-if="EDITION === 'mil'" class="devtag mil" title="Packages from this page are set up for the MIL edition of TAK. Projects here are kept separate from the CIV site.">MIL</span>
    <div class="tools">
      <span class="grp">
        <button class="quiet sq" :disabled="!store.canUndo" title="Undo (Ctrl+Z)" aria-label="Undo" @click="store.undo()"><Icon name="undo" /></button>
        <button class="quiet sq" :disabled="!store.canRedo" title="Redo (Ctrl+Y)" aria-label="Redo" @click="store.redo()"><Icon name="redo" /></button>
      </span>
      <span class="grp">
        <button class="quiet" title="Start a new project: name it, pick platforms, then look around" @click="wizardOpen = true">New…</button>
        <button class="quiet" @click="fileInput?.click()">Open…</button>
        <button class="quiet" title="Take the 2-minute guided tour" @click="startTour('build')">Tour</button>
      </span>
      <input ref="fileInput" type="file" accept=".json,.zip,application/json,application/zip" hidden @change="onOpen" />
      <span class="grp">
        <button class="quiet" title="Describe a screen in words; Claude drafts it" @click="draftOpen = true">Describe…</button>
        <button class="quiet" title="Claude writes the code behind your buttons, for one platform" @click="buildOpen = true">Build plugin…</button>
      </span>
      <button data-tour="save" title="Download the project as a .takui.json file" @click="onSave">Save file</button>
      <button class="primary" data-tour="export" title="Build the handoff package for a coding agent" @click="exportOpen = true">Export for agent…</button>
    </div>
  </header>
</template>

<style scoped>
.top { display: flex; align-items: center; gap: 8px; padding: 8px 12px 8px 6px; border-bottom: 1px solid var(--line); }
.home { gap: 2px; padding-left: 4px; color: var(--muted); }
.name { font: 650 18px/1.2 var(--display); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 60px; }
.ver { color: var(--muted); font-variant-numeric: tabular-nums; }
.devtag { font-weight: 650; color: var(--mark-fg); background: var(--mark); border-radius: 3px; padding: 1px 7px; white-space: nowrap; }
.mil { color: var(--accent-fg); background: var(--accent); }
.tools { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.tools button { white-space: nowrap; }
.grp { display: flex; padding-right: 8px; border-right: 1px solid var(--line); }
.quiet { padding: 6px 9px; }
.sq { padding: 6px; }
@media (max-width: 1100px) {
  .top { flex-wrap: wrap; }
  .tools { width: 100%; margin: 0; padding: 3px 0 3px 6px; overflow-x: auto; }
}
/* the two that finish the job stay in reach without scrolling sideways */
@media (max-width: 700px) { .tools > button { order: -1; } }
</style>
