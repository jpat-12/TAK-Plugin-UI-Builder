<script setup lang="ts">
// Project file operations. "Save" = download a .takui.json: localStorage autosave is only
// this browser's scratch copy (static site, PLAN.md D6), the file is the real save.
import { ref } from 'vue';
import { useProject } from '../store/project';
import { buildOpen, draftOpen, signals, wizardOpen } from './ui';
import { startTour } from '../tour/state';
import { exportOpen } from '../export/state';
import { CHANNEL } from './channel';
import { downloadProject, readProjectFile } from './openFile';
import { goHome, startProject } from './projects';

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
    <button class="brand" title="All your projects" @click="goHome">◂ Projects</button>
    <span v-if="CHANNEL === 'dev'" class="devtag" title="Preview of upcoming features. Projects here are kept separate from the live site; use Save file to keep anything important.">DEV PREVIEW</span>
    <span class="name">{{ store.project.meta.name || 'Untitled' }} <small>v{{ store.project.meta.version }}</small></span>
    <span class="spacer" />
    <button title="Take the 2-minute guided tour" @click="startTour('build')">Tour</button>
    <button title="Start a new project: name it, pick platforms, then look around" @click="wizardOpen = true">New…</button>
    <button title="Describe a screen in words; Claude drafts it" @click="draftOpen = true">✨ Describe…</button>
    <button @click="fileInput?.click()">Open…</button>
    <input ref="fileInput" type="file" accept=".json,.zip,application/json,application/zip" hidden @change="onOpen" />
    <button data-tour="save" title="Download the project as a .takui.json file" @click="onSave">Save file</button>
    <button title="Claude writes the code behind your buttons, for one platform" @click="buildOpen = true">🔨 Build plugin…</button>
    <button class="primary" data-tour="export" title="Build the handoff package for a coding agent" @click="exportOpen = true">Export for agent…</button>
    <span class="sep" />
    <button :disabled="!store.canUndo" title="Undo (Ctrl+Z)" @click="store.undo()">↶</button>
    <button :disabled="!store.canRedo" title="Redo (Ctrl+Y)" @click="store.redo()">↷</button>
  </header>
</template>

<style scoped>
.devtag { font-size: 10px; font-weight: 700; letter-spacing: .06em; color: #fff; background: #c2410c; border-radius: 4px; padding: 2px 6px; margin-left: 8px; }
.top { display: flex; align-items: center; gap: 6px; padding: 6px 12px; border-bottom: 1px solid var(--line); background: var(--panel); }
.brand { font-weight: 700; font-size: 13px; }
.name { color: var(--muted); font-size: 13px; margin-left: 10px; }
.spacer { flex: 1; }
.sep { width: 1px; height: 20px; background: var(--line); margin: 0 4px; }
button, select { font: inherit; font-size: 12px; padding: 5px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--fg); cursor: pointer; }
button:disabled { opacity: .4; cursor: default; }
.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
@media (max-width: 700px) { .brand, .name { display: none; } }
</style>
