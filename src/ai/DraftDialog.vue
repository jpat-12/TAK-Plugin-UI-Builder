<script setup lang="ts">
// "Describe a screen": the user writes what they want, Claude drafts it, the user previews
// and inserts (one undo step). The key is the viewer's own and stays in their browser.
import { computed, ref } from 'vue';
import { componentSpec } from '../spec/catalog';
import type { Node } from '../spec/types';
import { useProject } from '../store/project';
import Icon from '../app/Icon.vue';
import { draftOpen } from '../app/ui';
import { isRemembered, loadKey, MODEL, saveKey } from './keys';
import KeyField from './KeyField.vue';
import { draftToNodes, type DraftResult } from './draft';

const store = useProject();
const description = ref('');
const mode = ref<'new-screen' | 'insert'>('new-screen');
const key = ref(loadKey());
// opt-in: by default the key lasts only as long as this tab (see keys.ts)
const remember = ref(isRemembered());
const busy = ref(false);
const error = ref('');
const result = ref<DraftResult | null>(null);
let abort: AbortController | null = null;

const EXAMPLES = [
  'A hazard report form: hazard type dropdown, severity, location picked on the map, a photo, notes, and a Send button that drops a marker for the team.',
  'A medic roster with each person\'s callsign and a colored status badge, plus buttons for me to set my own status.',
  'Settings for a server connection: address, username, API key, a connect-on-startup switch, and a Test button.',
];

const canGo = computed(() => !!description.value.trim() && !!key.value.trim() && !busy.value);

async function generate() {
  error.value = '';
  result.value = null;
  busy.value = true;
  abort = new AbortController();
  saveKey(key.value.trim(), remember.value);
  try {
    // the SDK loads on first use only, so people who never draft don't download it
    const { requestDraft } = await import('./client');
    const draft = await requestDraft(key.value.trim(), description.value, store.project, { signal: abort.signal });
    result.value = draftToNodes(draft, store.project);
  } catch (e) {
    const known = (e as Error).name === 'DraftError';
    error.value = known ? (e as Error).message : `Something went wrong: ${(e as Error).message}`;
    if (!known) console.warn('[takui] draft failed', e);
  } finally {
    busy.value = false;
    abort = null;
  }
}
function cancel() { abort?.abort(); }
function insert() {
  if (!result.value) return;
  store.applyDraft(result.value, mode.value);
  close();
}
function close() {
  if (busy.value) cancel();
  draftOpen.value = false;
  result.value = null;
  error.value = '';
}
/** flat, indented outline of the drafted tree for the preview */
const outline = computed(() => {
  const rows: { depth: number; label: string; text: string; extra: string }[] = [];
  const go = (n: Node, depth: number) => {
    const spec = componentSpec(n.kind, n.type);
    const text = String(n.props.text ?? n.props.title ?? n.props.label ?? '');
    const extra = [n.bind ? `⇄ ${n.bind}` : '', ...Object.entries(n.on ?? {}).map(([e, a]) => `${e} → ${a}`)].filter(Boolean).join('  ');
    rows.push({ depth, label: spec?.label ?? n.type, text, extra });
    if (n.kind === 'container') for (const c of n.children) go(c, depth + 1);
  };
  for (const c of result.value?.root.children ?? []) go(c, 0);
  return rows;
});
</script>

<template>
  <div v-if="draftOpen" class="ui-scrim" @click.self="close">
    <div class="ui-dlg dlg" role="dialog" aria-label="Describe a screen">
      <header>
        <h2>Describe a screen</h2>
        <button class="ui-x" aria-label="Close" @click="close"><Icon name="close" /></button>
      </header>

      <div v-if="!result" class="body">
        <p class="muted">Say what the screen is for and what's on it, in plain words. Claude drafts it. You preview it, then insert and adjust.</p>
        <textarea v-model="description" rows="5" spellcheck="true" placeholder="e.g. A form to request supplies: item, quantity, where to deliver on the map, and a Send button…" :disabled="busy" />
        <div class="examples">
          <span class="muted">Try:</span>
          <button v-for="(ex, i) in EXAMPLES" :key="i" class="chip" :disabled="busy" @click="description = ex">{{ ex.split(/:| with /)[0] }}</button>
        </div>

        <div class="row">
          <label><input v-model="mode" type="radio" value="new-screen" :disabled="busy" /> As a new screen</label>
          <label><input v-model="mode" type="radio" value="insert" :disabled="busy" /> Add to the current screen{{ store.selected ? ' (at the selection)' : '' }}</label>
        </div>

        <KeyField v-model="key" v-model:remember="remember" :disabled="busy">Each draft is one {{ MODEL }} request (usually a few cents).</KeyField>

        <p v-if="error" class="err">{{ error }}</p>
        <div class="actions">
          <button v-if="busy" @click="cancel">Cancel</button>
          <button class="primary" :disabled="!canGo" @click="generate">{{ busy ? 'Drafting… (this can take a little while)' : 'Draft it' }}</button>
        </div>
      </div>

      <div v-else class="body">
        <h3>{{ result.title }}</h3>
        <p class="muted">{{ result.count }} component{{ result.count === 1 ? '' : 's' }}<template v-if="result.newFields.length">. New data fields: {{ result.newFields.map((f) => f.key).join(', ') }}</template><template v-if="result.newActions.length">. New actions: {{ result.newActions.map((a) => a.label).join(', ') }}</template></p>
        <ul v-if="result.notes.length" class="notes"><li v-for="(n, i) in result.notes" :key="i">{{ n }}</li></ul>
        <ul class="outline">
          <li v-for="(r, i) in outline" :key="i" :style="{ paddingLeft: r.depth * 16 + 'px' }">
            <b>{{ r.label }}</b> <span v-if="r.text">"{{ r.text }}"</span> <code v-if="r.extra">{{ r.extra }}</code>
          </li>
        </ul>
        <div class="actions">
          <button @click="result = null">Change description</button>
          <button @click="generate">Try again</button>
          <button class="primary" @click="insert">Insert {{ mode === 'new-screen' ? 'as a new screen' : 'here' }}</button>
        </div>
        <p class="muted small">You can undo the insert with Ctrl+Z.</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dlg { max-width: 640px; }
.muted { color: var(--muted); margin: 0 0 12px; } .small { margin: 10px 0 0; text-align: right; }
textarea { padding: 10px; font-size: 15px; }
.examples { display: flex; gap: 4px 14px; flex-wrap: wrap; align-items: baseline; margin: 8px 0 16px; }
.examples .muted { margin: 0; }
.chip { border: 0; padding: 2px 0; background: none; color: var(--accent); text-decoration: underline; text-underline-offset: 3px; text-align: left; }
.row { display: flex; gap: 8px 20px; flex-wrap: wrap; margin-bottom: 14px; }
.row label { display: inline-flex; align-items: center; gap: 8px; }
.err { color: var(--err); }
.actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 16px; flex-wrap: wrap; }
.actions button { padding: 8px 16px; }
.notes { margin: 8px 0; padding-left: 18px; color: var(--warn); }
.outline { list-style: none; padding: 12px 14px; margin: 10px 0; border-radius: 4px; background: var(--bg); max-height: 40vh; overflow: auto; }
.outline li { padding: 3px 0; }
.outline code { color: var(--accent); }
</style>
