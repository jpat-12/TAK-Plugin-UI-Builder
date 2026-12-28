<script setup lang="ts">
// Bottom bar: validator issues + spelling. Clicking an issue jumps to what it's about.
import { computed, ref } from 'vue';
import { locate } from '../spec/tree';
import { useProject } from '../store/project';
import { dictionary } from '../spell/dictionary';
import SpellList from '../spell/SpellList.vue';
import { leftTab } from './ui';
import Icon from './Icon.vue';

const store = useProject();
const open = ref(false);
const errors = computed(() => store.issues.filter((i) => i.severity === 'error').length);
const warnings = computed(() => store.issues.length - errors.value);
const typos = computed(() => store.spelling.length);

function go(ref?: string, path = '') {
  if (ref && locate(store.project, ref)) return store.select(ref);
  if (ref && store.project.screens.some((s) => s.id === ref)) return store.selectScreen(ref);
  if (path.startsWith('/actions')) { leftTab.value = 'actions'; return; }
  if (path.startsWith('/state')) { leftTab.value = 'data'; return; }
  store.select(null); // project-level: the screen inspector shows meta + entry
}
</script>

<template>
  <footer class="pb" :class="{ open }" data-tour="problems">
    <button class="sum" @click="open = !open">
      <span v-if="!store.issues.length && !typos" class="ok"><Icon name="check" />No problems</span>
      <span v-if="errors" class="err"><Icon name="error" />{{ errors }} error{{ errors === 1 ? '' : 's' }}</span>
      <span v-if="warnings" class="warn"><Icon name="alert" />{{ warnings }} warning{{ warnings === 1 ? '' : 's' }}</span>
      <span v-if="typos" class="typo"><Icon name="spelling" />{{ typos }} spelling</span>
      <span v-if="!dictionary" class="muted">Loading spell check…</span>
      <Icon class="chev" :name="open ? 'chev-down' : 'chev-up'" />
    </button>
    <div v-if="open && (store.issues.length || typos)" class="body">
      <ul>
        <li v-for="(i, k) in store.issues" :key="k" :class="i.severity" @click="go(i.ref, i.path)">
          <Icon :name="i.severity === 'error' ? 'error' : 'alert'" /><button>{{ i.message }}</button>
        </li>
      </ul>
      <template v-if="typos">
        <h5>Spelling <small>click a word for fixes</small></h5>
        <SpellList :items="store.spelling" show-where />
      </template>
    </div>
  </footer>
</template>

<style scoped>
.pb { border-top: 1px solid var(--line); }
.sum { display: flex; gap: 18px; justify-content: flex-start; width: 100%; padding: 7px 14px; border: 0; border-radius: 0; background: none; }
.sum span { display: inline-flex; align-items: center; gap: 6px; font-weight: 650; }
.chev { margin-left: auto; color: var(--muted); }
.ok { color: var(--ok); } .err, .error > svg { color: var(--err); } .warn, .warning > svg { color: var(--warn); } .typo { color: var(--fg); }
.sum .muted { color: var(--muted); font-weight: 400; }
.body { max-height: 32vh; overflow: auto; padding: 2px 14px 12px; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: flex; align-items: center; gap: 8px; cursor: pointer; border-radius: 3px; } li:hover { background: var(--wash); }
li button { border: 0; background: none; padding: 5px 0; text-align: left; justify-content: flex-start; flex: 1; }
h5 { margin: 12px 0 4px; }
</style>
