// WearTAK emitter: Project → Kotlin for a Wear OS watch plugin's HOSTED UI. WearTAK draws a
// plugin's page itself (Compose for Wear OS) from a declarative card list the plugin returns from
// IWearTakPlugin.getMainUiSchema(), and its settings page from getSettingsSchema(); taps come back
// through invokeMainUiAction(actionId, args). So this emitter generates those schemas and the
// action dispatcher, not screens. See src/spec/weartak.ts for what was read from which source.
//
// Generated (package <packageId>.hosted), dropped into the WearTAK plugin starter
// (aegorsuch/weartak-plugin-template @ f9850fd, Kotlin, JVM 17):
//   PluginState.kt — the data fields (+ SharedPreferences load/save for remembered ones)
//   Actions.kt     — one method per action, its intent as KDoc (the agent implements these)
//   HostedUi.kt    — mainUiSchema() / settingsSchema() / settingsValues() / applySettings() /
//                    invokeMainUiAction(): the Binder delegates to these
// Compiled in test/emit-weartak.test.ts with kotlinc against the SDK's own source.

import { bannerShowsTitle } from '../spec/banner';
import { hiddenOn, withOverrides } from '../spec/overrides';
import type { Action, ContainerNode, ElementNode, Node, Project, Screen, StateField } from '../spec/types';
import {
  countCards, elementRole, headingTitle, optionsFor, settingsFields, wearIcon, weartakBanner, weartakHome, weartakPages,
  WEARTAK_MAX_CARDS,
} from '../spec/weartak';
import {
  bannerPlan, camel, commentSafe, HEADER_NOTE, itemFieldsOf, lookOf, pascal, presentImages, shortName, upperSnake, tableColumns,
  type FileMap, type ImagePaths,
} from './common';

const I = '    ';

const KT_RESERVED = new Set(('as break class continue do else false for fun if in interface is null object package return super this throw true '
  + 'try typealias typeof val var when while').split(' '));
const ktIdent = (s: string) => (KT_RESERVED.has(s) ? `${s}_` : s);
/** A Kotlin string literal ($ would start a template) */
export const kt = (s: string) => JSON.stringify(s).replace(/\$/g, '\\$');
const dbl = (n: number) => (Number.isInteger(n) ? `${n}.0` : String(n));

// ------------------------------------------------------------------ data model

interface KField {
  f: StateField;
  name: string;
  /** PluginState.X_OPTIONS for enums */
  opts?: string;
  /** list item class (simple name, nested in PluginState) */
  itemClass?: string;
  items?: Map<string, KField>;
}
interface Model { pkg: string; top: Map<string, KField>; lists: KField[] }

function ktType(k: KField): string {
  switch (k.f.type) {
    case 'number': return 'Double';
    case 'boolean': return 'Boolean';
    case 'datetime': return 'Long';
    case 'point': return 'Point?';
    case 'list': return `MutableList<${k.itemClass}>`;
    default: return 'String';
  }
}

function defaultKt(k: KField): string {
  const d = k.f.default;
  switch (k.f.type) {
    case 'number': return dbl(typeof d === 'number' ? d : Number(d) || 0);
    case 'boolean': return String(d === true || d === 'true');
    case 'datetime': return '0L';
    case 'point': return 'null';
    case 'list': return 'mutableListOf()';
    case 'enum': return kt(typeof d === 'string' && d ? d : k.f.options?.[0]?.value ?? '');
    default: return kt(typeof d === 'string' ? d : d == null ? '' : String(d));
  }
}

function buildModel(p: Project): Model {
  const top = new Map<string, KField>();
  const lists: KField[] = [];
  for (const f of p.state) {
    const k: KField = { f, name: ktIdent(camel(f.key)) };
    if (f.type === 'enum') k.opts = `${upperSnake(f.key)}_OPTIONS`;
    if (f.type === 'list') {
      k.itemClass = `${pascal(f.key)}Item`;
      k.items = new Map(itemFieldsOf(f).map((it) => [it.key, {
        f: it, name: ktIdent(camel(it.key)),
        opts: it.type === 'enum' ? `${upperSnake(f.key)}_${upperSnake(it.key)}_OPTIONS` : undefined,
      }]));
      lists.push(k);
    }
    top.set(f.key, k);
  }
  return { pkg: `${p.meta.packageId}.hosted`, top, lists };
}

const optsLit = (o: { value: string; label: string }[]) => `listOf(${o.map((x) => `${kt(x.value)} to ${kt(x.label)}`).join(', ')})`;

function pluginStateKt(p: Project, m: Model): string {
  const L: string[] = [
    `package ${m.pkg}`, '',
    'import android.content.SharedPreferences', '',
    '/**',
    ` * The plugin's data fields. ${HEADER_NOTE}`,
    ' * The hosted page is rebuilt from this on every refresh, so change values here, then call',
    ' * HostedUi.changed() so WearTAK re-reads the page.',
    ' */',
    'class PluginState {',
  ];
  const field = (k: KField, ind: string) => {
    const doc = [k.f.label, k.f.description, k.f.type === 'datetime' ? 'Epoch millis; 0 = not set.' : '',
      k.f.type === 'contact' ? 'TAK contact UID or callsign.' : '', k.f.persisted ? 'Remembered across restarts (see load/save).' : '']
      .filter(Boolean).map((s) => commentSafe(String(s))).join(' ');
    if (doc) L.push(`${ind}/** ${doc} */`);
    L.push(`${ind}${k.f.type === 'list' ? 'val' : 'var'} ${k.name}: ${ktType(k)} = ${defaultKt(k)}`);
  };
  for (const k of m.top.values()) field(k, I);
  L.push('', `${I}/** A map location (WGS84). */`, `${I}data class Point(val lat: Double, val lon: Double)`);
  for (const l of m.lists) {
    L.push('', `${I}/** One row of ${commentSafe(l.f.label || l.f.key)}. */`, `${I}class ${l.itemClass} {`);
    for (const it of l.items!.values()) field(it, I + I);
    L.push(`${I}}`);
  }

  // persistence: only remembered fields
  const persisted = [...m.top.values()].filter((k) => k.f.persisted);
  const key = (k: KField) => kt(`${p.meta.packageId}.${k.f.key}`);
  L.push('', `${I}/** Read remembered fields. Call once at plugin start. */`, `${I}fun load(prefs: SharedPreferences) {`);
  for (const k of persisted) {
    switch (k.f.type) {
      case 'boolean': L.push(`${I}${I}${k.name} = prefs.getBoolean(${key(k)}, ${k.name})`); break;
      case 'number': L.push(`${I}${I}${k.name} = prefs.getString(${key(k)}, null)?.toDoubleOrNull() ?: ${k.name}`); break;
      case 'datetime': L.push(`${I}${I}${k.name} = prefs.getLong(${key(k)}, ${k.name})`); break;
      case 'point': L.push(`${I}${I}${k.name} = prefs.getString(${key(k)}, null)?.split(',')?.mapNotNull { it.toDoubleOrNull() }?.takeIf { it.size == 2 }?.let { Point(it[0], it[1]) } ?: ${k.name}`); break;
      case 'list': L.push(`${I}${I}// TODO: ${k.f.key} is remembered: restore its rows (e.g. from JSON)`); break;
      default: L.push(`${I}${I}${k.name} = prefs.getString(${key(k)}, null) ?: ${k.name}`);
    }
  }
  L.push(`${I}}`, '', `${I}/** Write remembered fields. HostedUi calls its onChanged callback after every change: save there. */`, `${I}fun save(prefs: SharedPreferences) {`);
  if (persisted.some((k) => k.f.type !== 'list')) {
    L.push(`${I}${I}prefs.edit()`);
    for (const k of persisted) {
      switch (k.f.type) {
        case 'boolean': L.push(`${I}${I}${I}.putBoolean(${key(k)}, ${k.name})`); break;
        case 'number': L.push(`${I}${I}${I}.putString(${key(k)}, ${k.name}.toString())`); break;
        case 'datetime': L.push(`${I}${I}${I}.putLong(${key(k)}, ${k.name})`); break;
        case 'point': L.push(`${I}${I}${I}.putString(${key(k)}, ${k.name}?.let { "\${it.lat},\${it.lon}" })`); break;
        case 'list': break;
        default: L.push(`${I}${I}${I}.putString(${key(k)}, ${k.name})`);
      }
    }
    L.push(`${I}${I}${I}.apply()`);
  }
  for (const k of persisted.filter((x) => x.f.type === 'list')) L.push(`${I}${I}// TODO: ${k.f.key} is remembered: store its rows (e.g. as JSON)`);
  if (!persisted.length) L.push(`${I}${I}// nothing is remembered`);
  L.push(`${I}}`);

  // enum option tables
  const enums: { name: string; f: StateField }[] = [];
  for (const k of m.top.values()) {
    if (k.opts) enums.push({ name: k.opts, f: k.f });
    for (const it of k.items?.values() ?? []) if (it.opts) enums.push({ name: it.opts, f: it.f });
  }
  L.push('', `${I}companion object {`);
  for (const e of enums) L.push(`${I}${I}/** ${commentSafe(e.f.label || e.f.key)}: value to label */`, `${I}${I}val ${e.name}: List<Pair<String, String>> = ${optsLit(optionsFor({ props: {} } as ElementNode, e.f))}`);
  L.push(`${I}${I}/** The label shown for a choice value */`,
    `${I}${I}fun labelOf(options: List<Pair<String, String>>, value: String): String = options.firstOrNull { it.first == value }?.second ?: value`,
    `${I}${I}/** The choice after [value], wrapping around (a chip tap steps through the choices) */`,
    `${I}${I}fun next(options: List<Pair<String, String>>, value: String): String {`,
    `${I}${I}${I}if (options.isEmpty()) return value`,
    `${I}${I}${I}val i = options.indexOfFirst { it.first == value }`,
    `${I}${I}${I}return options[(i + 1) % options.size].first`,
    `${I}${I}}`,
    `${I}}`, '}', '');
  return L.join('\n');
}

// ------------------------------------------------------------------ actions

/** Actions handled inside HostedUi: navigate to another hosted page */
const internalNav = (p: Project, a: Action) =>
  a.kind === 'navigate' && !!a.params?.screen && weartakPages(p).some((s) => s.id === a.params!.screen);

/** Per action: the item class its rows pass ("Any" when rows of different lists trigger it), or null */
function actionParams(p: Project, m: Model): Map<string, string | null> {
  const res = new Map<string, string | null>(p.actions.map((a) => [a.id, null]));
  const note = (actionId: string | undefined, cls: string) => {
    if (!actionId || !res.has(actionId)) return;
    const prev = res.get(actionId);
    res.set(actionId, prev && prev !== cls ? 'Any' : cls);
  };
  const visit = (n: Node, list: KField | undefined) => {
    if (n.kind === 'container') {
      if (n.type === 'list') {
        const l = n.bind ? m.top.get(n.bind) : undefined;
        if (l?.itemClass) note(n.on?.itemClick, l.itemClass);
        n.children.forEach((c) => visit(c, l?.itemClass ? l : list));
        return;
      }
      n.children.forEach((c) => visit(c, list));
      return;
    }
    if (n.type === 'table' && n.bind) {
      const l = m.top.get(n.bind);
      if (l?.itemClass) note(n.on?.rowClick, l.itemClass);
    }
    if (list?.itemClass && ['chip', 'icon'].includes(elementRole(n, undefined, true))) note(n.on?.click, list.itemClass);
  };
  for (const s of weartakPages(p)) visit(s.root, undefined);
  return res;
}

function actionsKt(p: Project, m: Model, params: Map<string, string | null>): string {
  const triggers = new Map<string, string[]>();
  for (const s of p.screens) {
    const stack: Node[] = [s.root];
    while (stack.length) {
      const n = stack.pop()!;
      for (const [ev, a] of Object.entries(n.on ?? {})) triggers.set(a, [...(triggers.get(a) ?? []), `#${n.id} (${ev})`]);
      if (n.kind === 'container') stack.push(...n.children);
    }
  }
  const L = [
    `package ${m.pkg}`, '',
    '/**',
    ` * Everything the plugin's watch UI can ask for. ${HEADER_NOTE}`,
    ' * Implement this once (usually next to the plugin runtime) and pass it to HostedUi.',
    ' * Each KDoc is the designer\'s description of the behavior: build exactly that.',
    ' * Runs on a Binder thread: post UI or long work elsewhere; use the host controls for CoT and map work.',
    ' */',
    'interface Actions {',
  ];
  const navs = p.actions.filter((a) => internalNav(p, a));
  for (const a of p.actions) {
    if (internalNav(p, a)) continue;
    const param = params.get(a.id);
    L.push('', `${I}/**`, `${I} * ${commentSafe(a.label)} [${a.kind}${a.params && Object.keys(a.params).length ? `: ${Object.entries(a.params).map(([k, v]) => `${k}=${commentSafe(v)}`).join(', ')}` : ''}]`,
      `${I} *`, `${I} * ${commentSafe(a.intent || 'TODO: no description; ask the designer.')}`,
      `${I} * Triggered by: ${commentSafe((triggers.get(a.id) ?? ['nothing yet']).join(', '))}`,
      ...(param ? [`${I} * @param item the tapped row (null when triggered from outside a list)`] : []),
      `${I} */`, `${I}fun ${ktIdent(camel(a.id))}(${param ? `item: ${param === 'Any' ? 'Any' : `PluginState.${param}`}?` : ''})`);
  }
  if (navs.length) L.push('', `${I}// Handled by HostedUi (they switch the watch page): ${navs.map((a) => a.id).join(', ')}`);
  L.push('}', '');
  return L.join('\n');
}

// ------------------------------------------------------------------ hosted page

interface Scope { v: string; list: KField; argsVar: string; idx: string }
interface Ctx {
  p: Project;
  m: Model;
  params: Map<string, string | null>;
  L: string[];
  /** dispatcher branches for chips the page generates itself (toggles, choice steppers, map) */
  internal: string[];
}

function resolve(ctx: Ctx, bind: string | undefined, scope?: Scope): { k: KField; expr: string } | undefined {
  if (!bind) return undefined;
  if (bind.startsWith('$item.')) {
    const k = scope?.list.items?.get(bind.slice(6));
    return k && scope ? { k, expr: `${scope.v}.${k.name}` } : undefined;
  }
  const k = ctx.m.top.get(bind);
  return k ? { k, expr: `state.${k.name}` } : undefined;
}

function display(r: { k: KField; expr: string }): string {
  const { k, expr } = r;
  switch (k.f.type) {
    case 'enum': return k.opts ? `PluginState.labelOf(PluginState.${k.opts}, ${expr})` : expr;
    case 'number': return `fmt(${expr})`;
    case 'boolean': return `(if (${expr}) "Yes" else "No")`;
    case 'datetime': return `time(${expr})`;
    case 'point': return `point(${expr})`;
    case 'list': return `(${expr}.size.toString() + " items")`;
    default: return expr;
  }
}

function cond(ctx: Ctx, n: Node, scope?: Scope): string | undefined {
  const w = n.visibleWhen;
  if (!w) return undefined;
  const r = resolve(ctx, w.key, scope);
  if (!r) return undefined;
  const t = r.k.f.type;
  const v = r.expr;
  const truthy = t === 'boolean' ? v : t === 'number' ? `${v} != 0.0` : t === 'datetime' ? `${v} != 0L` : t === 'list' ? `${v}.isNotEmpty()` : t === 'point' ? `${v} != null` : `${v}.isNotEmpty()`;
  if (w.op === 'truthy') return truthy;
  if (w.op === 'falsy') return `!(${truthy})`;
  const lit = t === 'number' ? dbl(Number(w.value) || 0) : t === 'boolean' ? String(w.value === true || w.value === 'true') : kt(String(w.value ?? ''));
  const eq = `${v} == ${lit}`;
  return w.op === 'eq' ? eq : `!(${eq})`;
}

/** Kotlin for running a spec action from the page (item = the row, when there is one) */
function call(ctx: Ctx, actionId: string | undefined, item: string): string | undefined {
  if (!actionId) return undefined;
  const a = ctx.p.actions.find((x) => x.id === actionId);
  if (!a) return undefined;
  if (internalNav(ctx.p, a)) return `page = ${kt(a.params!.screen!)}`;
  const param = ctx.params.get(a.id);
  if (!param) return `actions.${ktIdent(camel(a.id))}()`;
  if (item === 'null') return `actions.${ktIdent(camel(a.id))}(null)`;
  return `actions.${ktIdent(camel(a.id))}(${param === 'Any' ? item : `${item} as? PluginState.${param}`})`;
}

const textOf = (n: Node, prop: string, fallback = '') => String(n.props[prop] ?? '').trim() || fallback;

/** Card id: the node id, plus the row index inside a list (ids must be unique on the page) */
const cardId = (id: string, scope?: Scope) => (scope ? `${kt(`${id}#`)} + ${scope.idx}` : kt(id));
const argsOf = (scope?: Scope) => (scope ? scope.argsVar : 'NO_ARGS');

function gen(ctx: Ctx, raw: Node, ind: string, group: string | undefined, isRoot = false) {
  const n = withOverrides(raw, 'weartak');
  if (hiddenOn(n, 'weartak')) { ctx.L.push(`${ind}// #${n.id} is hidden on WearTAK`); return; }
  const c = cond(ctx, n);
  const inner = c ? ind + I : ind;
  if (c) ctx.L.push(`${ind}if (${c}) {`);
  if (n.kind === 'container') container(ctx, n, inner, isRoot);
  else element(ctx, n, inner, group, undefined);
  if (c) ctx.L.push(`${ind}}`);
}

function container(ctx: Ctx, n: ContainerNode, ind: string, isRoot: boolean) {
  const title = isRoot ? '' : headingTitle(n);
  if (title) ctx.L.push(`${ind}status(cards, ${kt(n.id)}, ${kt(title)})${n.type === 'collapsible' ? ' // always open: the watch page has no collapsing' : ''}`);
  if (n.type === 'list') return list(ctx, n, ind);
  if (n.type === 'tabs') ctx.L.push(`${ind}// #${n.id}: tabs show one after another on the watch, each under its title`);
  // icons side by side in a row or grid share a group: the host puts up to 3 in one line
  const group = n.type === 'row' || n.type === 'grid' ? n.id : undefined;
  for (const ch of n.children) gen(ctx, ch, ind, group);
}

function element(ctx: Ctx, n: ElementNode, ind: string, group: string | undefined, scope: Scope | undefined) {
  const L = (s: string) => ctx.L.push(ind + s);
  const r = resolve(ctx, n.bind, scope);
  const role = elementRole(n, r?.k.f, !!scope);
  const id = cardId(n.id, scope);
  const args = argsOf(scope);
  const label = (fallback: string) => textOf(n, 'label') || r?.k.f.label || fallback;
  L(`// #${n.id} (${n.type})`);
  switch (role) {
    case 'none':
      L(n.type === 'image' ? '// no image: the hosted page draws text, chips and the SDK\'s icons only'
        : n.type === 'chat-send' ? '// no GeoChat box: the hosted page has no text entry. Use a chip with canned messages, or the plugin\'s own activity.'
          : n.type === 'divider' ? '// cards are already separated on the watch' : '// nothing to show');
      return;
    case 'chip': {
      const text = n.type === 'icon-button' ? textOf(n, 'tooltip', 'Action') : n.type === 'map-item-ref' ? label('Map item') : textOf(n, 'text', 'Button');
      const act = n.on?.click;
      L(act ? `chip(cards, ${id}, ${kt(text)}, ${kt(act)}, ${args})` : `chip(cards, ${id}, ${kt(text)}, "ui:none", NO_ARGS, enabled = false) // no action picked yet`);
      return;
    }
    case 'icon': {
      const act = n.on?.click;
      const grp = scope ? `${kt(`${group ?? n.id}#`)} + ${scope.idx}` : kt(group ?? n.id);
      L(`icon(cards, ${id}, ${kt(textOf(n, 'tooltip', 'Action'))}, MainUiActionContract.${wearIcon(n.props.icon)}, ${act ? kt(act) : '"ui:none"'}, ${args}, ${grp}${act ? '' : ', enabled = false'})`);
      return;
    }
    case 'action':
      L(`actionCard(cards, ${id}, ${kt(label('Map item'))}, ${r ? display(r) : '""'}, "Open", ${kt(n.on!.click!)}, ${args})`);
      return;
    case 'map': {
      const where = r ? r.expr : 'the location';
      L(`chip(cards, ${id}, ${kt(textOf(n, 'text', 'Show on map'))}, ${kt(`ui:map:${n.id}`)}, ${args})`);
      ctx.internal.push(`${kt(`ui:map:${n.id}`)} -> { /* TODO #${n.id}: show ${scope ? `the tapped row's ${n.bind ?? 'location'}` : where} on the watch map through the host's map controls (Host Services SDK target action, or a MapLayerCommandParcel) */ }`);
      return;
    }
    case 'toggle': {
      const name = label('Switch');
      L(`chip(cards, ${id}, ${kt(`${name}: `)} + (if (${r!.expr}) "On" else "Off"), ${kt(`ui:toggle:${n.id}`)}, NO_ARGS)`);
      const then = call(ctx, n.on?.change, 'null');
      ctx.internal.push(`${kt(`ui:toggle:${n.id}`)} -> { ${r!.expr} = !${r!.expr}${then ? `; ${then}` : ''} }`);
      return;
    }
    case 'cycle': {
      const opts = r!.k.opts ? `PluginState.${r!.k.opts}` : optsLit(optionsFor(n, r!.k.f));
      L(`chip(cards, ${id}, ${kt(`${label('Choose')}: `)} + PluginState.labelOf(${opts}, ${r!.expr}), ${kt(`ui:cycle:${n.id}`)}, NO_ARGS)`);
      const then = call(ctx, n.on?.change, 'null');
      ctx.internal.push(`${kt(`ui:cycle:${n.id}`)} -> { ${r!.expr} = PluginState.next(${opts}, ${r!.expr})${then ? `; ${then}` : ''} }`);
      return;
    }
    case 'status': {
      const p = n.props;
      const val = r ? display(r) : undefined;
      let title: string; let sub: string | undefined;
      switch (n.type) {
        case 'heading': case 'empty-state': title = kt(textOf(n, 'text')); break;
        case 'label': title = kt(textOf(n, 'text') || r?.k.f.label || n.bind || ''); sub = val; break;
        case 'status-badge': title = kt(r?.k.f.label || 'Status'); sub = val; break;
        case 'stat': title = kt(textOf(n, 'caption', 'Value')); sub = val && (p.unit ? `${val} + ${kt(` ${p.unit}`)}` : val); break;
        case 'timer': {
          const warn = typeof p.warnMinutes === 'number' ? p.warnMinutes : undefined;
          title = kt(label('Timer'));
          sub = r ? `clock(${r.expr}, ${p.mode === 'countdown'}${warn !== undefined ? `, ${Math.round(warn)}` : ''})` : '"Not set"';
          break;
        }
        case 'alert': {
          const tone = String(p.tone ?? 'info');
          title = kt(tone[0]!.toUpperCase() + tone.slice(1));
          sub = val ?? kt(textOf(n, 'text'));
          break;
        }
        case 'progress': title = kt(label('Progress')); sub = r ? `fmt(${r.expr}) + ${kt(` / ${typeof p.max === 'number' ? p.max : 100}`)}` : '"Working…"'; break;
        case 'loading': title = kt(textOf(n, 'text', 'Loading…')); break;
        case 'callsign': title = '"Callsign"'; sub = val ?? 'hostCallsign.ifBlank { "Unknown" }'; break;
        default:
          title = kt(label(n.bind ?? 'Value'));
          sub = val ?? '"Not set"';
          if (!scope && ['text-input', 'number-input', 'text-area', 'slider', 'checkbox', 'toggle', 'dropdown', 'radio-group'].includes(n.type)) {
            L('// shown read-only: the hosted page can\'t edit this. Put it on a settings screen to make it editable on the watch.');
          } else if (!scope && ['datetime', 'color-picker', 'contact-picker', 'cot-type-picker', 'data-package-attach', 'map-point-picker'].includes(n.type)) {
            L('// shown read-only: WearTAK has no picker for this. Set it from an action (e.g. the watch\'s own position), or in the plugin\'s own activity.');
          }
      }
      L(`status(cards, ${id}, ${title}${sub ? `, ${sub}` : ''})`);
      return;
    }
  }
}

/** Bound display values in a row template: they become one card per item (title + " · "-joined subtitle) */
function rowParts(ctx: Ctx, nodes: Node[], scope: Scope): string[] {
  const parts: string[] = [];
  const visit = (raw: Node) => {
    const n = withOverrides(raw, 'weartak');
    if (hiddenOn(n, 'weartak')) return;
    if (n.kind === 'container') { n.children.forEach(visit); return; }
    const role = elementRole(n, undefined, true);
    if (role !== 'status' && role !== 'action') return;
    const r = resolve(ctx, n.bind, scope);
    if (r) parts.push(n.type === 'stat' && n.props.unit ? `${display(r)} + ${kt(` ${n.props.unit}`)}` : display(r));
    else if (n.type === 'callsign') parts.push('hostCallsign');
    else if (!n.bind && textOf(n, 'text')) parts.push(kt(textOf(n, 'text')));
  };
  nodes.forEach(visit);
  return parts;
}

function rows(ctx: Ctx, ind: string, nodeId: string, listField: KField, parts: (s: Scope) => string[], clickAction: string | undefined,
  rowChildren: Node[], emptyText: string) {
  const L = (s: string, d = 0) => ctx.L.push(ind + I.repeat(d) + s);
  const lv = `state.${listField.name}`;
  const v = `${listField.name}Item`;
  const scope: Scope = { v, list: listField, argsVar: 'rowArgs', idx: 'i' };
  L(`for ((i, ${v}) in ${lv}.withIndex()) {`);
  L(`if (cards.size >= MAX_CARDS - 1) { status(cards, ${kt(`${nodeId}#more`)}, "+" + (${lv}.size - i) + " more"); break }`, 1);
  L(`val rowArgs = mapOf("list" to ${kt(listField.f.key)}, "row" to i.toString())`, 1);
  const ps = parts(scope);
  const title = ps[0] ?? '"Item " + (i + 1)';
  const sub = ps.length > 1 ? `listOf(${ps.slice(1).join(', ')}).filter { it.isNotBlank() }.joinToString(" · ")` : 'null';
  if (clickAction) L(`actionCard(cards, ${kt(`${nodeId}#`)} + i, ${title}, ${sub}, "Open", ${kt(clickAction)}, rowArgs)`, 1);
  else L(`status(cards, ${kt(`${nodeId}#`)} + i, ${title}, ${sub})`, 1);
  // buttons in the row template: one chip per row each
  const visit = (raw: Node, group: string | undefined) => {
    const n = withOverrides(raw, 'weartak');
    if (hiddenOn(n, 'weartak')) return;
    if (n.kind === 'container') { n.children.forEach((c) => visit(c, n.type === 'row' || n.type === 'grid' ? n.id : group)); return; }
    const role = elementRole(n, undefined, true);
    if (role !== 'chip' && role !== 'icon' && role !== 'map') return;
    const c = cond(ctx, n, scope);
    const before = ctx.L.length;
    element(ctx, n, ind + I.repeat(c ? 2 : 1), group, scope);
    if (c) { ctx.L.splice(before, 0, `${ind}${I}if (${c}) {`); L('}', 1); }
  };
  rowChildren.forEach((c) => visit(c, undefined));
  L('}');
  L(`if (${lv}.isEmpty()) status(cards, ${kt(`${nodeId}#empty`)}, ${kt(emptyText)})`);
}

function list(ctx: Ctx, n: ContainerNode, ind: string) {
  const lf = n.bind ? ctx.m.top.get(n.bind) : undefined;
  if (!lf?.items) { ctx.L.push(`${ind}// #${n.id}: no list connected`); return; }
  ctx.L.push(`${ind}// #${n.id}: one card per ${commentSafe(lf.f.label || lf.f.key)} row${n.children.some((c) => c.visibleWhen) ? ' (row "show only when" rules apply to its buttons only)' : ''}`);
  rows(ctx, ind, n.id, lf, (s) => rowParts(ctx, n.children, s), n.on?.itemClick, n.children, textOf(n, 'emptyText', 'Nothing here yet'));
}

function table(ctx: Ctx, n: ElementNode, ind: string) {
  const lf = n.bind ? ctx.m.top.get(n.bind) : undefined;
  if (!lf?.items) { ctx.L.push(`${ind}// #${n.id}: no list connected`); return; }
  const cols = tableColumns(n.props).length ? tableColumns(n.props) : [...lf.items.keys()];
  ctx.L.push(`${ind}// #${n.id} (table): one card per row; columns become the title and subtitle`);
  rows(ctx, ind, n.id, lf, (s) => cols.flatMap((col) => {
    const k = lf.items!.get(col);
    return k ? [display({ k, expr: `${s.v}.${k.name}` })] : [];
  }), n.on?.rowClick, [], textOf(n, 'emptyText', 'No rows'));
}

function pageFun(ctx: Ctx, s: Screen, home: string | undefined): string {
  const fn = `${camel(s.id)}Cards`;
  ctx.L.push('', `${I}/** ${commentSafe(s.title)} (#${s.id}, ${s.surface}). Needs ${countCards(ctx.p, s)} card(s) with every condition true; the host shows ${WEARTAK_MAX_CARDS}. */`,
    `${I}private fun ${fn}(cards: MutableList<MainUiCardParcel>) {`);
  if (s.id !== home) ctx.L.push(`${I}${I}back(cards)`);
  if (weartakBanner(ctx.p, s)) {
    const b = bannerPlan(ctx.p)!;
    const text = [...(bannerShowsTitle(ctx.p, s, 'weartak') ? [b.title] : []), ...(b.subtitle ? [b.subtitle] : [])].map(kt).join(', ');
    // "#" can't start a component id, so the banner's card id can't collide with one
    ctx.L.push(`${I}${I}status(cards, "#banner", ${text}) // the banner: the host draws no logos or custom colors`);
  }
  const start = ctx.L.length;
  const walkTop = (raw: Node, ind: string) => {
    const n = withOverrides(raw, 'weartak');
    if (n.kind === 'element' && n.type === 'table') {
      if (hiddenOn(n, 'weartak')) { ctx.L.push(`${ind}// #${n.id} is hidden on WearTAK`); return; }
      const c = cond(ctx, n);
      if (c) ctx.L.push(`${ind}if (${c}) {`);
      table(ctx, n, c ? ind + I : ind);
      if (c) ctx.L.push(`${ind}}`);
      return;
    }
    gen(ctx, raw, ind, undefined, raw === s.root);
  };
  // tables are elements but repeat like lists: route them through table() wherever they sit
  walkTopTree(ctx, s.root, `${I}${I}`, walkTop);
  if (ctx.L.length === start) ctx.L.push(`${I}${I}// empty screen`);
  ctx.L.push(`${I}}`);
  return fn;
}

/** gen() with tables intercepted at any depth */
function walkTopTree(ctx: Ctx, root: Node, ind: string, onNode: (n: Node, ind: string) => void) {
  const hasTable = (n: Node): boolean => (n.kind === 'element' ? n.type === 'table' : n.children.some(hasTable));
  if (!hasTable(root)) { onNode(root, ind); return; }
  // rebuild gen's container walk so tables nested in containers go to table()
  const visit = (raw: Node, d: string, isRoot: boolean) => {
    const n = withOverrides(raw, 'weartak');
    if (n.kind === 'element') { if (n.type === 'table') onNode(raw, d); else gen(ctx, raw, d, undefined); return; }
    if (hiddenOn(n, 'weartak')) { ctx.L.push(`${d}// #${n.id} is hidden on WearTAK`); return; }
    if (n.type === 'list' || !hasTable(n)) { gen(ctx, raw, d, undefined, isRoot); return; }
    const c = cond(ctx, n);
    const inner = c ? d + I : d;
    if (c) ctx.L.push(`${d}if (${c}) {`);
    const title = isRoot ? '' : headingTitle(n);
    if (title) ctx.L.push(`${inner}status(cards, ${kt(n.id)}, ${kt(title)})`);
    for (const ch of n.children) {
      if (ch.kind === 'element' && ch.type !== 'table') gen(ctx, ch, inner, n.type === 'row' || n.type === 'grid' ? n.id : undefined);
      else visit(ch, inner, false);
    }
    if (c) ctx.L.push(`${d}}`);
  };
  visit(root, ind, true);
}

function hostedUiKt(p: Project, m: Model, params: Map<string, string | null>): string {
  const ctx: Ctx = { p, m, params, L: [], internal: [] };
  const pages = weartakPages(p);
  const home = weartakHome(p);
  const fns = pages.map((s) => ({ s, fn: pageFun(ctx, s, home) }));
  const pageCode = ctx.L;

  // settings
  const fields = settingsFields(p);
  const settingsScreen = p.screens.find((s) => s.surface === 'settings');
  const S: string[] = [];
  S.push('', `${I}/** The host's settings page for this plugin: ${fields.length} field(s) from ${p.screens.filter((s) => s.surface === 'settings').map((s) => `#${s.id}`).join(', ') || 'no settings screen'}. */`,
    `${I}fun settingsSchema(): SettingsSchemaParcel {`,
    `${I}${I}val raw = SettingsSchemaParcel(`,
    `${I}${I}${I}title = ${settingsScreen ? kt(settingsScreen.title) : 'null'},`,
    `${I}${I}${I}fields = listOf(`);
  const boolSettings = new Set(fields.filter((x) => x.type === 'TOGGLE').map((x) => x.field.key));
  for (const { node, field, type } of fields) {
    const n = withOverrides(node, 'weartak');
    const k = m.top.get(field.key)!;
    const a: string[] = [`fieldId = ${kt(field.key)}`, `label = ${kt(textOf(n, 'label') || field.label || field.key)}`, `fieldType = SettingsFieldTypes.${type}`];
    if (type === 'SELECT') a.push(`options = ${k.opts ? `PluginState.${k.opts}` : optsLit(optionsFor(n, field))}.map { SettingsOptionParcel(it.first, it.second) }`);
    const d = field.default;
    const lit = type === 'TOGGLE' ? String(d === true || d === 'true') : d === undefined || d === null || d === '' ? undefined : String(d);
    if (lit !== undefined) a.push(`defaultValueLiteral = ${kt(lit)}`);
    if (n.props.required === true && lit !== undefined) a.push('required = true');
    const w = n.visibleWhen;
    if (w && boolSettings.has(w.key)) {
      // the SDK's condition grammar only compares toggle values: key == literal / key != literal
      const want = w.op === 'truthy' || (w.op === 'eq' && (w.value === true || w.value === 'true')) || (w.op === 'neq' && (w.value === false || w.value === 'false'));
      a.push(`visibleWhenKey = ${kt(w.key)}`, `visibleWhenLiteral = ${kt(String(want))}`);
    }
    if (typeof n.props.unit === 'string' && n.props.unit) a.push(`helpText = ${kt(`In ${n.props.unit}`)}`);
    const secret = type === 'STRING' && /key|token|secret|password|credential/i.test(`${field.key} ${field.label ?? ''}`);
    S.push(`${I}${I}${I}${I}// #${node.id}${w && !boolSettings.has(w.key) ? ' ("show only when" dropped: WearTAK settings can only depend on a switch)' : ''}`
      + (secret ? ' (looks like a credential: hosted STRING fields are not masked. Consider the plugin\'s own activity, as Ditto does)' : ''),
      `${I}${I}${I}${I}SettingsFieldParcel(${a.join(', ')}),`);
  }
  S.push(`${I}${I}${I}),`, `${I}${I})`,
    `${I}${I}return when (val v = SettingsSchemaContractValidator.validate(raw)) {`,
    `${I}${I}${I}is ContractValidationResult.Ok -> v.value`,
    `${I}${I}${I}is ContractValidationResult.Err -> SettingsSchemaContractValidator.sanitize(raw).also { Log.w(TAG, "settings schema: \${v.issues}") }`,
    `${I}${I}}`, `${I}}`);
  S.push('', `${I}/** Current settings values, typed the way the starter's SettingsApplyValidator expects. */`, `${I}fun settingsValues(): Bundle = Bundle().apply {`);
  for (const { field, type } of fields) {
    const k = m.top.get(field.key)!;
    S.push(`${I}${I}${type === 'TOGGLE' ? 'putBoolean' : type === 'NUMBER' ? 'putDouble' : 'putString'}(${kt(field.key)}, state.${k.name})`);
  }
  S.push(`${I}}`, '', `${I}/** Apply values the host's settings page accepted (call after SettingsApplyValidator succeeds). */`,
    `${I}@Suppress("DEPRECATION")`, `${I}fun applySettings(values: Bundle) {`);
  for (const { node, field, type } of fields) {
    const k = m.top.get(field.key)!;
    const v = `state.${k.name}`;
    const key = kt(field.key);
    const read = type === 'TOGGLE' ? `values.getBoolean(${key}, ${v})`
      : type === 'NUMBER' ? `(values.get(${key}) as? Number)?.toDouble() ?: values.getString(${key})?.toDoubleOrNull() ?: ${v}`
        : `values.getString(${key}) ?: ${v}`;
    const then = call(ctx, node.on?.change, 'null');
    if (then) S.push(`${I}${I}if (values.containsKey(${key})) { val before = ${v}; ${v} = ${read}; if (${v} != before) ${then} }`);
    else S.push(`${I}${I}if (values.containsKey(${key})) ${v} = ${read}`);
  }
  S.push(`${I}${I}changed()`, `${I}}`);

  // dispatcher
  const D: string[] = ['', `${I}/**`, `${I} * Call from IWearTakPlugin.invokeMainUiAction. Returns false for an id this design doesn't know.`,
    `${I} * The host only sends ids from cards it was given, and re-reads the page afterwards.`, `${I} */`,
    `${I}fun invokeMainUiAction(actionId: String?, args: Bundle?): Boolean {`,
    `${I}${I}val row = rowItem(args?.getString("list"), args?.getString("row")?.toIntOrNull())`,
    `${I}${I}when (actionId) {`,
    `${I}${I}${I}"ui:back" -> page = HOME`];
  for (const b of ctx.internal) D.push(`${I}${I}${I}${b}`);
  for (const a of p.actions) D.push(`${I}${I}${I}${kt(a.id)} -> ${call(ctx, a.id, 'row')}`);
  D.push(`${I}${I}${I}else -> return false`, `${I}${I}}`, `${I}${I}changed()`, `${I}${I}return true`, `${I}}`,
    '', `${I}/** The list row a tapped card belongs to */`, `${I}private fun rowItem(list: String?, row: Int?): Any? = when (list) {`);
  for (const l of m.lists) D.push(`${I}${I}${kt(l.f.key)} -> row?.let { state.${l.name}.getOrNull(it) }`);
  D.push(`${I}${I}else -> null`, `${I}}`);
  // a list whose rows aren't read anywhere still compiles: `row` is used by the when above only if some action takes an item
  if (![...params.values()].some(Boolean)) D.splice(D.findIndex((l) => l.includes('val row = ')), 1);

  const L: string[] = [
    `package ${m.pkg}`, '',
    'import android.os.Bundle',
    'import android.util.Log',
    'import com.weartak.plugin.sdk.MainUiActionContract',
    'import com.weartak.plugin.sdk.model.MainUiCardParcel',
    'import com.weartak.plugin.sdk.model.MainUiCardTypes',
    'import com.weartak.plugin.sdk.model.PluginMainUiSchemaParcel',
    'import com.weartak.plugin.sdk.model.SettingsFieldParcel',
    'import com.weartak.plugin.sdk.model.SettingsFieldTypes',
    'import com.weartak.plugin.sdk.model.SettingsOptionParcel',
    'import com.weartak.plugin.sdk.model.SettingsSchemaParcel',
    'import com.weartak.plugin.sdk.validation.ContractValidationResult',
    'import com.weartak.plugin.sdk.validation.MainUiSchemaContractValidator',
    'import com.weartak.plugin.sdk.validation.SettingsSchemaContractValidator',
    'import java.text.SimpleDateFormat',
    'import java.util.Date',
    'import java.util.Locale', '',
    '/**',
    ` * ${commentSafe(p.meta.name)} on WearTAK: the hosted page and settings, built from the design. ${HEADER_NOTE}`,
    ' *',
    ' * WearTAK draws these cards itself: a STATUS card is a bold title with a subtitle, an ACTION card is a',
    ' * chip (or one of the SDK\'s icons). There is one hosted page per plugin, so pane and dialog screens',
    ' * share it: [page] says which one is showing, navigate actions change it, and a BACK icon returns home.',
    ' *',
    ' * @param onChanged runs after every change made here: save remembered fields and tell the host',
    ' *   (PluginHostNotifier.mainUiStateChanged) so it re-reads the page.',
    ' */',
    'class HostedUi(',
    `${I}val state: PluginState,`,
    `${I}private val actions: Actions,`,
    `${I}private val onChanged: () -> Unit = {},`,
    ') {',
    `${I}/** Which screen the hosted page shows: ${pages.map((s) => kt(s.id)).join(', ') || 'none'} */`,
    `${I}var page: String = HOME`, '',
    `${I}/** My callsign from the host (HostSettingsParcel.callsign): set it in onHostSettingsChanged */`,
    `${I}var hostCallsign: String = ""`, '',
    `${I}/** Tell the host the page changed (after updating [state] from outside, e.g. a CoT arrived) */`,
    `${I}fun changed() = onChanged()`, '',
    `${I}/** Return from IWearTakPlugin.getMainUiSchema(). Rebuilt on every call, so it always shows current values. */`,
    `${I}fun mainUiSchema(): PluginMainUiSchemaParcel {`,
    `${I}${I}val cards = ArrayList<MainUiCardParcel>()`,
    `${I}${I}when (page) {`,
    ...fns.map(({ s, fn }) => `${I}${I}${I}${kt(s.id)} -> ${fn}(cards)`),
    fns.length ? `${I}${I}${I}else -> { page = HOME; ${fns.find((x) => x.s.id === home)!.fn}(cards) }` : `${I}${I}${I}else -> {}`,
    `${I}${I}}`,
    `${I}${I}val raw = PluginMainUiSchemaParcel(cards = cards.take(MAX_CARDS))`,
    `${I}${I}return when (val v = MainUiSchemaContractValidator.validate(raw)) {`,
    `${I}${I}${I}is ContractValidationResult.Ok -> v.value`,
    `${I}${I}${I}is ContractValidationResult.Err -> MainUiSchemaContractValidator.sanitize(raw).also { Log.w(TAG, "main UI schema: \${v.issues}") }`,
    `${I}${I}}`,
    `${I}}`,
    ...pageCode,
    ...S,
    ...D,
    '',
    `${I}// ---- card builders (MainUiCardParcel + MainUiActionContract, SDK @ bd4ec11) ----`, '',
    `${I}private fun status(cards: MutableList<MainUiCardParcel>, id: String, title: String, subtitle: String? = null) {`,
    `${I}${I}cards += MainUiCardParcel(cardType = MainUiCardTypes.STATUS, cardId = id, title = title.ifBlank { "—" }, subtitle = subtitle)`,
    `${I}}`, '',
    `${I}/** A chip only (the card's title is hidden) */`,
    `${I}private fun chip(cards: MutableList<MainUiCardParcel>, id: String, label: String, actionId: String, args: Map<String, String>, enabled: Boolean = true) {`,
    `${I}${I}cards += MainUiCardParcel(`,
    `${I}${I}${I}cardType = MainUiCardTypes.ACTION, cardId = id, title = label.ifBlank { "—" },`,
    `${I}${I}${I}content = MainUiActionContract.createPresentedContent(actionId, label.ifBlank { "—" }, MainUiActionContract.TEXT, showTitle = false, enabled = enabled, args = args),`,
    `${I}${I})`,
    `${I}}`, '',
    `${I}/** Title + subtitle with a chip under them */`,
    `${I}private fun actionCard(cards: MutableList<MainUiCardParcel>, id: String, title: String, subtitle: String?, label: String, actionId: String, args: Map<String, String>) {`,
    `${I}${I}cards += MainUiCardParcel(`,
    `${I}${I}${I}cardType = MainUiCardTypes.ACTION, cardId = id, title = title.ifBlank { "—" }, subtitle = subtitle,`,
    `${I}${I}${I}content = MainUiActionContract.createContent(actionId, label, true, args),`,
    `${I}${I})`,
    `${I}}`, '',
    `${I}/** One of the SDK's icons; up to 3 consecutive icons with the same group share a line */`,
    `${I}private fun icon(cards: MutableList<MainUiCardParcel>, id: String, label: String, icon: String, actionId: String, args: Map<String, String>, group: String, enabled: Boolean = true) {`,
    `${I}${I}cards += MainUiCardParcel(`,
    `${I}${I}${I}cardType = MainUiCardTypes.ACTION, cardId = id, title = label.ifBlank { "—" },`,
    `${I}${I}${I}content = MainUiActionContract.createPresentedContent(actionId, label.ifBlank { "—" }, MainUiActionContract.ICON, actionIcon = icon, actionGroup = group, showTitle = false, enabled = enabled, args = args),`,
    `${I}${I})`,
    `${I}}`, '',
    `${I}/** The header's back arrow on every page but the first (the SDK allows one HEADER_END action) */`,
    `${I}private fun back(cards: MutableList<MainUiCardParcel>) {`,
    `${I}${I}cards += MainUiCardParcel(`,
    `${I}${I}${I}cardType = MainUiCardTypes.ACTION, cardId = "ui-back", title = "Back",`,
    `${I}${I}${I}content = MainUiActionContract.createPresentedContent("ui:back", "Back", MainUiActionContract.ICON, actionIcon = MainUiActionContract.BACK, actionPlacement = MainUiActionContract.HEADER_END, showTitle = false),`,
    `${I}${I})`,
    `${I}}`, '',
    `${I}private fun fmt(d: Double): String = if (d % 1.0 == 0.0 && !d.isInfinite()) d.toLong().toString() else String.format(Locale.US, "%.2f", d)`,
    `${I}private fun time(ms: Long): String = if (ms == 0L) "Not set" else SimpleDateFormat("MMM d HH:mm", Locale.US).format(Date(ms))`,
    `${I}private fun point(p: PluginState.Point?): String = p?.let { String.format(Locale.US, "%.5f, %.5f", it.lat, it.lon) } ?: "Not set"`,
    `${I}/** Time since (or, counting down, until) [ms] as H:MM:SS; "!" once past [warnMinutes]. Re-read when the page refreshes. */`,
    `${I}private fun clock(ms: Long, countdown: Boolean, warnMinutes: Int = -1): String {`,
    `${I}${I}if (ms == 0L) return "Not set"`,
    `${I}${I}val d = if (countdown) ms - System.currentTimeMillis() else System.currentTimeMillis() - ms`,
    `${I}${I}val s = Math.abs(d) / 1000`,
    `${I}${I}val text = String.format(Locale.US, "%s%d:%02d:%02d", if (d < 0) "-" else "", s / 3600, (s / 60) % 60, s % 60)`,
    `${I}${I}val late = warnMinutes >= 0 && (if (countdown) d <= warnMinutes * 60_000L else d >= warnMinutes * 60_000L)`,
    `${I}${I}return if (late) "\$text !" else text`,
    `${I}}`, '',
    `${I}companion object {`,
    `${I}${I}private const val TAG = ${kt(`${pascal(p.meta.packageId.split('.').pop()!)}HostedUi`)}`,
    `${I}${I}/** The page the plugin menu opens (the launch button's screen) */`,
    `${I}${I}const val HOME = ${kt(home ?? '')}`,
    `${I}${I}/** WearTakPluginContract.MAX_MAIN_UI_CARDS */`,
    `${I}${I}const val MAX_CARDS = ${WEARTAK_MAX_CARDS}`,
    `${I}${I}private val NO_ARGS: Map<String, String> = emptyMap()`,
    `${I}}`,
    '}', '',
  ];
  return L.join('\n');
}

// ------------------------------------------------------------------ docs

function scaffoldMd(p: Project, m: Model): string {
  const dir = `app/src/main/java/${m.pkg.replace(/\./g, '/')}`;
  const pages = weartakPages(p);
  const home = weartakHome(p);
  const over = pages.filter((s) => countCards(p, s) > WEARTAK_MAX_CARDS);
  return [
    `# WearTAK scaffold: ${p.meta.name}`, '',
    'Kotlin for a WearTAK watch plugin\'s **hosted UI**: WearTAK draws the plugin\'s page and settings itself from',
    'schemas the plugin returns, so this is those schemas plus the action dispatcher. It is not a screen layout.', '',
    `- \`${dir}/PluginState.kt\`: data fields, plus SharedPreferences load/save for remembered ones`,
    `- \`${dir}/Actions.kt\`: one method per action, with the designer's description. **Implement these.**`,
    `- \`${dir}/HostedUi.kt\`: \`mainUiSchema()\`, \`settingsSchema()\`, \`settingsValues()\`, \`applySettings()\`, \`invokeMainUiAction()\``, '',
    '## Wire it into the starter', '',
    '1. Start from the WearTAK plugin starter: `weartak-plugin-template` on TAK.gov (public mirror',
    '   `github.com/aegorsuch/weartak-plugin-template`, checked at `f9850fd2671d82a526e12fb858d075a766966552`).',
    '   Keep its service, manifest (`com.weartak.plugin.action.PLUGIN_SERVICE`, `com.weartak.plugin.permission.BIND_PLUGIN`),',
    '   lifecycle, signing scripts and settings plumbing. Change the application id, namespace, labels and icon.',
    `2. Copy \`${dir}/\` into the app module.`,
    '3. **SDK version.** The generated code uses `MainUiActionContract` (ACTION cards: chips and icons), which the',
    '   starter\'s bundled `app/libs` AARs predate. Build `weartak-plugin-sdk` from source (checked at',
    '   `bd4ec1124f16dee5286ae47194d4160276f6b4e0`) or use an authorized SDK artifact, replace both AARs, then add',
    '   any Binder methods the newer `IWearTakPlugin` declares (for example `initializePluginV3`). Don\'t invent a',
    '   Maven coordinate for the SDK.',
    '4. In the starter\'s runtime (`TemplatePluginRuntime`), create one `HostedUi(PluginState(), yourActions) { … }` whose',
    '   callback saves remembered fields (`state.save(prefs)`) and calls `PluginHostNotifier.mainUiStateChanged(TAG, hostCallback)`.',
    '   Call `state.load(prefs)` once at start. Then delegate:',
    '   - `getMainUiSchema()` → `ui.mainUiSchema()` (drop the starter\'s `strictV1CardTypesOnly = true`: it rejects ACTION cards)',
    '   - `invokeMainUiAction(actionId, args)` → `ui.invokeMainUiAction(actionId, args)`',
    '   - `getSettingsSchema()` → `ui.settingsSchema()`; `getSettingsValues()` → `ui.settingsValues()`',
    '   - after `SettingsApplyValidator.applySettingsWithResult(...)` succeeds → `ui.applySettings(result.values)`',
    '   - `onHostSettingsChanged(host)` → `ui.hostCallsign = host.callsign`',
    '   - keep advertising `hostedMainUi = true` in `getCapabilities()`',
    '5. Build and test: `./gradlew --no-daemon :app:testDebugUnitTest :app:assembleDebug` (JDK 17, Android SDK).',
    ...(p.entry.iconImage ? [`6. **Launch icon:** \`app/src/main/res/drawable/${shortName(p)}_icon.png\` is the designer's icon. Point the manifest's \`android:icon\` at \`@drawable/${shortName(p)}_icon\` in place of the starter's icon.`] : []),
    '',
    '## What the watch shows', '',
    `- **Plugin menu entry** (WearTAK Settings → Plugins): the plugin's display name, "${p.entry.label}". It opens the hosted page on \`${home ?? '(no page)'}\`.`,
    `- **Hosted page**: ${pages.map((s) => `\`${s.id}\` (${countCards(p, s)} cards)`).join(', ') || 'none'}. One page at a time; navigate actions switch it and the header's back arrow returns to \`${home ?? ''}\`.`,
    '  Layout flattens to a vertical card list: a section title is a bold card, a bound value is a card\'s subtitle, a button is a chip,',
    '  and an icon button is one of the SDK\'s icons (NOTE, BLOODHOUND, STOP, TARGET, BACK) when its hint names one.',
    '- **Settings page**: inputs on settings screens become hosted settings fields (switch → TOGGLE, text → STRING,',
    '  number/slider → NUMBER, dropdown/radio → SELECT). That is the only place the watch can type text or numbers.',
    '- **On the page**, a switch bound to a yes/no field is a chip that flips it, and a dropdown or radio group is a chip that',
    '  steps through its choices. Other inputs show their value read-only.',
    ...(p.banner ? [`- **Banner**: a title card ("${bannerPlan(p)!.title}") at the top of ${(p.banner.showOn ?? 'home') === 'all' ? 'every page' : `\`${home ?? ''}\``}. The host draws cards itself, so banner logos don't show on the watch. Where the page has the same title, only the banner's second line shows.`] : []),
    ...(Object.keys(lookOf(p)).length ? ['- **Colors**: the hosted page is drawn in WearTAK\'s own colors (the schema has no color fields), so the designer\'s highlight, button and title-bar colors don\'t apply on the watch.'] : []),
    ...(over.length ? ['', `**Over the card limit:** ${over.map((s) => `\`${s.id}\` needs ${countCards(p, s)}`).join(', ')}. The host shows ${WEARTAK_MAX_CARDS}; the extra cards are dropped. Split the screen.`] : []),
    '', '## Limits (WearTakPluginContract / MainUiActionContract)', '',
    `- ${WEARTAK_MAX_CARDS} cards per page, 32 settings fields, card ids up to 128 UTF-8 bytes, titles up to 256. Lists stop at the limit with a "+N more" card.`,
    '- Action ids up to 128 bytes, labels up to 256. Row taps send `{"list": <key>, "row": <index>}` as action args; never put credentials in',
    '  action args (the host rejects keys like token, secret, password).',
    '- Binder calls and network work belong off the UI thread. Discard host controls on disconnect and reacquire them on rebind.',
    '- Keep touch targets inside the round screen and short; longer pages scroll.',
    '- Install with an authorized device and a compatible signer; production signing is on TAK.gov.', '',
    '_Checked by the builder\'s tests: compiled with kotlinc against the WearTAK plugin SDK source at bd4ec11. Not yet run on a watch._', '',
  ].join('\n');
}

/** The launch icon as an Android drawable in the starter app (its manifest icon). Banner logos aren't used: the host draws the page. */
export function weartakImages(p: Project): ImagePaths {
  return presentImages(p, { icon: `app/src/main/res/drawable/${shortName(p)}_icon.png` });
}

export function emitWeartak(p: Project): FileMap {
  const m = buildModel(p);
  const params = actionParams(p, m);
  const dir = `app/src/main/java/${m.pkg.replace(/\./g, '/')}`;
  return {
    'SCAFFOLD.md': scaffoldMd(p, m),
    [`${dir}/PluginState.kt`]: pluginStateKt(p, m),
    [`${dir}/Actions.kt`]: actionsKt(p, m, params),
    [`${dir}/HostedUi.kt`]: hostedUiKt(p, m, params),
  };
}
