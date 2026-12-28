<script setup lang="ts">
// Designer shell: left = palette / data / actions / JSON, center = canvas, right = inspector.
import { onBeforeUnmount, onMounted } from 'vue';
import { useProject } from '../store/project';
import Canvas from '../canvas/Canvas.vue';
import Palette from '../palette/Palette.vue';
import NodeInspector from '../inspector/NodeInspector.vue';
import ScreenInspector from '../inspector/ScreenInspector.vue';
import DataPanel from '../data/DataPanel.vue';
import ActionsPanel from '../data/ActionsPanel.vue';
import JsonPanel from '../data/JsonPanel.vue';
import CodePanel from '../data/CodePanel.vue';
import TopBar from './TopBar.vue';
import ProblemsBar from './ProblemsBar.vue';
import NewProjectWizard from './NewProjectWizard.vue';
import Home from './Home.vue';
import { syncLibrary, view } from './projects';
import Tour from '../tour/Tour.vue';
import ExportDialog from '../export/ExportDialog.vue';
import DraftDialog from '../ai/DraftDialog.vue';
import BuildDialog from '../ai/BuildDialog.vue';
import { leftTab as tab, type LeftTab as Tab } from './ui';
import './chrome.css';
import { loadDictionary } from '../spell/dictionary';

const store = useProject();
syncLibrary();
const TABS: { id: Tab; label: string }[] = [
  { id: 'add', label: 'Add' }, { id: 'data', label: 'Data' }, { id: 'actions', label: 'Actions' }, { id: 'code', label: 'Code' }, { id: 'json', label: 'JSON' },
];

function onKey(e: KeyboardEvent) {
  if (view.value !== 'editor') return;
  const t = e.target as HTMLElement;
  const typing = t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName);
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); if (e.shiftKey) store.redo(); else store.undo(); return; }
  if (mod && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); store.redo(); return; }
  if (typing || !store.selectedId) return;
  if (e.altKey && e.key.startsWith('Arrow')) {
    e.preventDefault();
    const id = store.selectedId;
    if (e.key === 'ArrowUp') store.nudge(id, -1);
    else if (e.key === 'ArrowDown') store.nudge(id, 1);
    else if (e.key === 'ArrowRight') store.indent(id);
    else store.outdent(id);
    return;
  }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); store.removeNode(store.selectedId); }
  else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); store.duplicateNode(store.selectedId); }
  else if (e.key === 'Escape') store.select(null);
}
onMounted(() => {
  window.addEventListener('keydown', onKey);
  loadDictionary();
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="app">
    <Home v-if="view === 'home'" />
    <template v-else>
    <TopBar />
    <div v-if="store.restoreNote" class="note">{{ store.restoreNote }} <button @click="store.restoreNote = ''">OK</button></div>
    <div class="main" :class="{ wide: tab !== 'add' && tab !== 'code', code: tab === 'code' }">
      <aside class="left" data-tour="left">
        <nav class="tabs">
          <button v-for="t in TABS" :key="t.id" :class="{ on: tab === t.id }" :data-tour="'tab-' + t.id" @click="tab = t.id">
            {{ t.label }}<small v-if="t.id === 'data'">{{ store.project.state.length }}</small><small v-if="t.id === 'actions'">{{ store.project.actions.length }}</small>
          </button>
        </nav>
        <div class="scroll">
          <Palette v-if="tab === 'add'" />
          <DataPanel v-else-if="tab === 'data'" />
          <ActionsPanel v-else-if="tab === 'actions'" />
          <CodePanel v-else-if="tab === 'code'" />
          <JsonPanel v-else />
        </div>
      </aside>
      <Canvas class="center" />
      <aside class="right scroll">
        <NodeInspector v-if="store.selected" :key="store.selected.node.id" :at="store.selected" />
        <ScreenInspector v-else />
      </aside>
    </div>
    <ProblemsBar />
    </template>
    <NewProjectWizard />
    <ExportDialog />
    <DraftDialog />
    <BuildDialog />
    <Tour />
  </div>
</template>

<style scoped>
.app { display: flex; flex-direction: column; height: 100%; }
.note { display: flex; align-items: center; gap: 10px; background: var(--wash); padding: 6px 14px; }
.main { flex: 1; display: grid; grid-template-columns: 276px minmax(0, 1fr) 316px; min-height: 0; }
.main.wide { grid-template-columns: 368px minmax(0, 1fr) 316px; }
.main.code { grid-template-columns: 520px minmax(0, 1fr) 316px; }
.left, .right { min-height: 0; display: flex; flex-direction: column; }
.left { border-right: 1px solid var(--line); }
.right { border-left: 1px solid var(--line); }
.scroll { overflow: auto; flex: 1; min-height: 0; }
.tabs { display: flex; padding: 6px 8px 0; }
.tabs button { flex: 1 1 auto; gap: 4px; padding: 7px 6px; border: 0; border-radius: 4px; background: none; color: var(--muted); }
.tabs button:hover { background: var(--wash); color: var(--fg); }
.tabs button.on { background: var(--wash); color: var(--accent); font-weight: 650; }
.tabs small { font-size: 12px; font-weight: 400; font-variant-numeric: tabular-nums; }
.center { min-height: 0; }
@media (max-width: 900px) {
  /* one column: the screen first, then what you can add to it, then its settings */
  .main, .main.wide, .main.code { display: flex; flex-direction: column; overflow: auto; }
  .center { order: -1; flex: 0 0 62vh; }
  .left, .right { flex: none; }
  .left, .right { border: 0; border-top: 1px solid var(--line); }
  .scroll { overflow: visible; }
}
</style>
