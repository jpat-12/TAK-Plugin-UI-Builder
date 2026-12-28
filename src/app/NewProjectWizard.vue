<script setup lang="ts">
// "New…" wizard: asks a few questions (start point, name, platforms), builds the project from
// the answers (setup.ts), then starts the look-around tour. Also greets a first-time visitor.
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { newProject } from '../spec/factory';
import { loadProject } from '../spec/load';
import { TARGETS, type Project, type Target } from '../spec/types';
import { TARGET_NAMES } from '../spec/validate';
import { useProject } from '../store/project';
import { TEMPLATES } from '../templates';
import { hasOriented, isFirstVisit, markWelcomed, startTour } from '../tour/state';
import { applySetup, checkAnswers, extractPrompt, packagePrefix, suggestPackageId, TARGET_BLURBS, type SetupAnswers } from './setup';
import { wizardOpen, wizardStart } from './ui';
import { readProjectFile } from './openFile';
import { startProject } from './projects';
import Icon from './Icon.vue';
import Thumb from '../skins/Thumb.vue';
import roundTrip from '../../docs/ROUND-TRIP.md?raw';

const store = useProject();
const STEPS = ['Start', 'Name', 'Platforms', 'Finish'] as const;
const step = ref(0);
const firstVisit = ref(false);

// ---- step 1: start point ----
const BLANK = 'blank';
const startId = ref(BLANK);
const HEADINGS = { 'Start from': 'Ready-made screens', Examples: 'Examples to look at' } as const;
const groups = (['Start from', 'Examples'] as const).map((g) => ({ g, items: TEMPLATES.filter((t) => t.group === g).map((t) => ({ ...t, project: baseFor(t.id) })) }));
function baseFor(id: string): Project {
  const t = TEMPLATES.find((x) => x.id === id);
  const r = t && loadProject(t.raw);
  return r && r.ok ? r.project : newProject();
}
const base = ref<Project>(newProject());
const startName = computed(() => (startId.value === BLANK ? 'Blank'
  : startId.value === IMPORT ? `Imported from ${importedFrom.value}`
  : TEMPLATES.find((t) => t.id === startId.value)?.name ?? 'Blank'));

// ---- step 1, import: an agent reads an existing plugin and writes a project file ----
const IMPORT = 'import';
const importing = ref(false);
const PROMPT = extractPrompt(roundTrip, 1) ?? '';
const copied = ref(false);
const importError = ref('');
const importedFrom = ref('');
const dragOver = ref(false);
async function copyPrompt() {
  try { await navigator.clipboard.writeText(PROMPT); } catch {
    // clipboard blocked (http, old browser): select the text so Ctrl+C works
    const pre = document.querySelector('.prompt pre');
    if (pre) window.getSelection()?.selectAllChildren(pre);
    return;
  }
  copied.value = true;
  setTimeout(() => { copied.value = false; }, 2000);
}
async function onImportFile(f: File | undefined) {
  importError.value = '';
  if (!f) return;
  const r = await readProjectFile(f);
  if (!r.ok) { importError.value = r.message; return; }
  importedFrom.value = r.from;
  startId.value = IMPORT;
  base.value = r.project;
  a.value = fresh(r.project, false);
  pkgTouched.value = true; // an imported plugin already has its real package id
  importing.value = false;
  step.value = 1;
}

// ---- steps 2–3: answers ----
const a = ref<SetupAnswers>(fresh(newProject(), true));
const pkgTouched = ref(false);
function fresh(p: Project, blank: boolean): SetupAnswers {
  return {
    name: blank ? '' : p.meta.name,
    description: p.meta.description,
    packageId: p.meta.packageId,
    author: p.meta.author ?? '',
    targets: [...p.meta.targets],
    surface: blank ? 'pane' : undefined,
  };
}
function pickStart(id: string) {
  startId.value = id;
  base.value = baseFor(id);
  a.value = fresh(base.value, id === BLANK);
  pkgTouched.value = false;
  step.value = 1;
}
/** the package id follows the name as it's typed, until the user edits the id themselves */
function onName() {
  const n = a.value.name;
  if (!pkgTouched.value && n.trim()) a.value.packageId = suggestPackageId(n, packagePrefix(base.value.meta.packageId));
}
function toggle(t: Target) {
  a.value.targets = a.value.targets.includes(t) ? a.value.targets.filter((x) => x !== t) : [...a.value.targets, t];
}
const allOn = computed(() => a.value.targets.length === TARGETS.length);
const problems = computed(() => checkAnswers(a.value));
const stepOk = computed(() => {
  if (step.value === 1) return !!a.value.name.trim() && !problems.value.some((p) => p.startsWith('Package'));
  if (step.value === 2) return a.value.targets.length > 0;
  return problems.value.length === 0;
});

// ---- step 4: create ----
const showAround = ref(true);
const nameInput = ref<HTMLInputElement | null>(null);

function reset() {
  step.value = 0;
  importing.value = wizardStart.value === 'import';
  wizardStart.value = 'pick';
  importError.value = '';
  startId.value = BLANK;
  base.value = newProject();
  a.value = fresh(base.value, true);
  pkgTouched.value = false;
  showAround.value = !hasOriented();
}
watch(wizardOpen, (on) => { if (on) reset(); });
watch(step, async (s) => { if (s === 1) { await nextTick(); nameInput.value?.focus(); } });

function close() {
  wizardOpen.value = false;
  markWelcomed();
}
function next() {
  if (!stepOk.value) return;
  if (step.value < STEPS.length - 1) step.value++;
  else create();
}
function create() {
  if (problems.value.length) return;
  // a new entry in the project list: whatever was open before stays there
  startProject(applySetup(base.value, a.value));
  firstVisit.value = false;
  close();
  if (showAround.value) startTour('orient');
}

onMounted(() => {
  if (isFirstVisit() && !store.project.screens.some((sc) => sc.root.children.length)) {
    firstVisit.value = true;
    wizardOpen.value = true;
  }
});
</script>

<template>
  <div v-if="wizardOpen" class="ui-scrim" @click.self="close" @keydown.esc="close">
    <div class="ui-dlg wiz" role="dialog" aria-label="New project">
      <header>
        <h2>{{ firstVisit ? 'Set up your first plugin' : 'New project' }}</h2>
        <button class="ui-x" aria-label="Close" @click="close"><Icon name="close" /></button>
      </header>
      <ol class="steps">
        <li v-for="(label, k) in STEPS" :key="label" :class="{ on: k === step, done: k < step }">
          <button :disabled="k > step" @click="step = k">{{ k + 1 }}. {{ label }}<Icon v-if="k < step" name="check" /></button>
        </li>
      </ol>

      <!-- 1 · start point -->
      <section v-if="step === 0 && importing" class="imp">
        <p class="lead">Bring in a plugin that's already built. Your coding agent reads its code and writes a project file this builder can open.</p>
        <ol>
          <li>Open the plugin's code in your coding agent (Claude Code, for example).</li>
          <li>Copy this prompt and paste it in. The agent doesn't change any plugin code.
            <div class="prompt">
              <button class="copy" @click="copyPrompt">{{ copied ? 'Copied' : 'Copy prompt' }}</button>
              <pre>{{ PROMPT }}</pre>
            </div>
          </li>
          <li>Upload what it made: <code>takui/&lt;name&gt;.takui.json</code>, or a zip of the <code>takui</code> folder.
            <label class="drop" :class="{ over: dragOver }" @dragover.prevent="dragOver = true" @dragleave="dragOver = false"
              @drop.prevent="dragOver = false; onImportFile($event.dataTransfer?.files[0])">
              <input type="file" accept=".json,.zip,application/json,application/zip" @change="onImportFile(($event.target as HTMLInputElement).files?.[0]); ($event.target as HTMLInputElement).value = ''" />
              <b>Choose a file</b> or drop it here
            </label>
          </li>
        </ol>
        <p v-if="importError" class="err pre">{{ importError }}</p>
        <p class="muted">Later, to send your changes back to the code, use Prompt 2 in the builder's round-trip guide (docs/ROUND-TRIP.md).</p>
      </section>

      <section v-else-if="step === 0">
        <p class="lead">What would you like to start from? A template gets you further along. You can change everything later.</p>
        <div class="grid">
          <button class="wide" data-tour="wiz-blank" @click="pickStart(BLANK)">
            <Icon name="pane" :size="26" /><span><b>Blank</b><small>An empty screen. Build it yourself.</small></span>
          </button>
          <button class="wide" data-tour="wiz-import" @click="importing = true">
            <Icon name="upload" :size="26" /><span><b>Import an existing plugin</b><small>Your coding agent turns a built plugin into a project here.</small></span>
          </button>
        </div>
        <template v-for="grp in groups" :key="grp.g">
          <h3>{{ HEADINGS[grp.g] }}</h3>
          <div class="grid pics">
            <div v-for="t in grp.items" :key="t.id" class="pic">
              <Thumb :project="t.project" />
              <button :data-tour="'tpl-' + t.id" @click="pickStart(t.id)">{{ t.name }}</button>
              <small>{{ t.blurb }}</small>
            </div>
          </div>
        </template>
      </section>

      <!-- 2 · name and details -->
      <section v-else-if="step === 1" @keydown.enter.exact="($event.target as HTMLElement).tagName !== 'TEXTAREA' && next()">
        <p class="lead">What's your plugin called? This name shows on its launch button and at the top of its screen.</p>
        <label class="f">Plugin name
          <input ref="nameInput" v-model="a.name" @input="onName" placeholder="e.g. Shift Check-In" spellcheck="true" />
        </label>
        <label class="f">What does it do? <small>(optional, one or two sentences)</small>
          <textarea v-model="a.description" rows="2" placeholder="e.g. Lets team members report whether they're fit for duty at the start of a shift." />
        </label>
        <div v-if="a.surface" class="f">How should it open?
          <div class="opts">
            <label :class="{ sel: a.surface === 'pane' }"><input v-model="a.surface" type="radio" value="pane" /><b>Side panel</b><small>Slides in beside the map. Best for most plugins.</small></label>
            <label :class="{ sel: a.surface === 'dialog' }"><input v-model="a.surface" type="radio" value="dialog" /><b>Pop-up</b><small>A small box in the middle of the screen, for quick one-off tasks.</small></label>
          </div>
        </div>
        <details class="more">
          <summary>Developer details <small>(filled in for you)</small></summary>
          <label class="f">Package id <small>(lowercase, dot-separated; your coding agent uses it as the app id)</small>
            <input v-model="a.packageId" class="mono" spellcheck="false" @input="pkgTouched = true" />
          </label>
          <label class="f">Author or team <small>(optional)</small>
            <input v-model="a.author" placeholder="e.g. County SAR IT" />
          </label>
        </details>
        <p v-for="p in problems.filter((x) => !x.startsWith('Pick'))" :key="p" class="err">{{ p }}</p>
      </section>

      <!-- 3 · platforms -->
      <section v-else-if="step === 2">
        <p class="lead">Which TAK apps should this plugin run on? Pick every one you want. It's one design for all of them.</p>
        <p class="tip">The preview switch above the canvas only shows the platforms you tick here. You can add or remove platforms later under <b>Plugin, Platforms</b> in the right-hand panel.</p>
        <div class="plats">
          <label v-for="t in TARGETS" :key="t" class="plat" :class="{ sel: a.targets.includes(t) }">
            <input type="checkbox" :checked="a.targets.includes(t)" @change="toggle(t)" />
            <Icon :name="t" :size="26" /><span><b>{{ TARGET_NAMES[t] }}</b> <em>{{ TARGET_BLURBS[t].device }}</em><small>{{ TARGET_BLURBS[t].blurb }}</small></span>
          </label>
        </div>
        <button type="button" class="link" @click="a.targets = allOn ? ['atak'] : [...TARGETS]">{{ allOn ? 'Just ATAK' : 'Select all' }}</button>
        <p v-if="!a.targets.length" class="err">Pick at least one platform.</p>
      </section>

      <!-- 4 · summary -->
      <section v-else>
        <p class="lead">Here's your project. Create it when you're ready.</p>
        <dl class="sum">
          <dt>Name</dt><dd>{{ a.name }}</dd>
          <dt>Starts from</dt><dd>{{ startName }}<template v-if="a.surface">, as a {{ a.surface === 'pane' ? 'side panel' : 'pop-up' }}</template></dd>
          <dt>Platforms</dt><dd>{{ TARGETS.filter((t) => a.targets.includes(t)).map((t) => TARGET_NAMES[t]).join(', ') }}</dd>
          <template v-if="a.description.trim()"><dt>Does</dt><dd>{{ a.description }}</dd></template>
          <dt>Package id</dt><dd class="mono">{{ a.packageId }}</dd>
        </dl>
        <label class="check"><input v-model="showAround" type="checkbox" /> Show me around after it opens (30 seconds)</label>
        <p v-for="p in problems" :key="p" class="err">{{ p }}</p>
      </section>

      <footer>
        <button v-if="step > 0" @click="step--">Back</button>
        <button v-else-if="importing" @click="importing = false">Back</button>
        <span class="spacer" />
        <button v-if="firstVisit && step === 0" class="quiet" @click="close">Skip, I'll explore</button>
        <button v-if="step > 0" class="primary" :disabled="!stepOk" @click="next">{{ step === STEPS.length - 1 ? 'Create project' : 'Next' }}</button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.wiz { max-width: 900px; }
.wiz > header { padding-bottom: 6px; }
.steps { display: flex; gap: 4px; list-style: none; margin: 0 24px; padding: 0 0 10px; border-bottom: 1px solid var(--line); }
.steps button { border: 0; padding: 5px 10px 5px 0; margin-right: 14px; background: none; color: var(--muted); opacity: 1; }
.steps .on button { color: var(--fg); font-weight: 650; text-decoration: underline; text-decoration-color: var(--accent); text-decoration-thickness: 3px; text-underline-offset: 7px; }
.steps .done button { color: var(--accent); }
section { padding: 16px 24px 22px; overflow: auto; flex: 1; min-height: 0; }
.lead { margin: 0 0 14px; font-size: 15px; max-width: 70ch; }
.tip { margin: 0 0 14px; color: var(--muted); max-width: 80ch; }
h3 { margin: 26px 0 10px; }
small { font-size: 13px; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.wide { justify-content: flex-start; gap: 14px; padding: 12px 14px; text-align: left; }
.wide svg { color: var(--accent); }
.wide b, .wide small { display: block; }
.wide b { font: 650 16px/1.25 var(--display); }
.wide small, .pic small { color: var(--muted); font-weight: 400; }
.pics { grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 20px 18px; }
.pic { position: relative; display: flex; flex-direction: column; }
/* the name is the button; it stretches over the picture so the whole tile is clickable */
.pic button { position: static; justify-content: flex-start; padding: 8px 0 1px; border: 0; background: none !important; font: 650 16px/1.25 var(--display); text-align: left; }
.pic button::after { content: ''; position: absolute; inset: 0; border-radius: 3px; }
.pic:hover :deep(.thumb) { outline: 3px solid var(--accent); outline-offset: 2px; }
.pic button:focus-visible { outline: none; } .pic button:focus-visible::after { outline: 3px solid var(--accent); outline-offset: 2px; }
.f { display: flex; flex-direction: column; gap: 5px; margin: 0 0 16px; font-weight: 650; max-width: 620px; }
.f small, .more summary small { font-weight: 400; color: var(--muted); }
.f input:not([type='radio']), .f textarea { font-weight: 400; padding: 8px 10px; font-size: 15px; }
.f .mono { font-family: var(--mono); font-size: 14px; }
.opts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-weight: 400; }
.opts label { display: grid; grid-template-columns: auto 1fr; column-gap: 10px; align-items: center; padding: 10px 12px; border: 1px solid var(--edge); border-radius: 4px; cursor: pointer; }
.opts small { grid-column: 2; }
.opts .sel, .plat.sel { background: var(--wash); border-color: var(--accent); }
.plats { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 10px; }
.plat { display: grid; grid-template-columns: auto auto 1fr; gap: 12px; align-items: center; padding: 11px 14px; border: 1px solid var(--edge); border-radius: 4px; cursor: pointer; }
.plat svg { color: var(--accent); }
.plat b { font: 650 16px/1.25 var(--display); }
.plat em { font-style: normal; color: var(--muted); margin-left: 4px; }
.plat small { display: block; color: var(--muted); }
.more { margin: 4px 0 8px; } .more summary { margin-bottom: 12px; font-weight: 650; }
.link { margin-top: 10px; }
.sum { display: grid; grid-template-columns: 110px 1fr; gap: 8px 12px; margin: 0 0 20px; font-size: 15px; max-width: 70ch; }
.sum dt { color: var(--muted); } .sum dd { margin: 0; } .sum .mono { font-family: var(--mono); font-size: 14px; }
.check { display: flex; align-items: center; gap: 8px; }
.err { color: var(--err); margin: 6px 0 0; } .err.pre { white-space: pre-wrap; }
.imp ol { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 14px; }
.prompt { position: relative; margin-top: 8px; background: var(--bg); border-radius: 4px; }
.prompt pre { margin: 0; padding: 48px 12px 12px; max-height: 240px; overflow: auto; font: 12px/1.5 var(--mono); white-space: pre-wrap; }
.copy { position: absolute; top: 8px; right: 20px; background: var(--accent); border-color: var(--accent); color: var(--accent-fg); font-weight: 650; }
.copy:hover { background: var(--accent); }
.drop { display: block; margin-top: 8px; padding: 22px; text-align: center; border: 2px dashed var(--edge); border-radius: 4px; cursor: pointer; }
.drop b { color: var(--accent); } .drop.over, .drop:hover { border-color: var(--accent); background: var(--wash); }
.drop input { display: none; }
.muted { color: var(--muted); margin-top: 14px; }
footer { display: flex; gap: 8px; padding: 12px 24px; border-top: 1px solid var(--line); }
footer button { padding: 8px 16px; }
.spacer { flex: 1; }
@media (max-width: 600px) {
  .grid:not(.pics), .opts, .plats { grid-template-columns: 1fr; }
  .pics { grid-template-columns: 1fr 1fr; gap: 16px 12px; }
  .steps, footer { margin-left: 16px; margin-right: 16px; padding-left: 0; padding-right: 0; }
  .steps button { margin-right: 4px; padding-right: 4px; }
  section { padding: 14px 16px; }
}
</style>
