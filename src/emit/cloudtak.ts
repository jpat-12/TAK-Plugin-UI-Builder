// CloudTAK emitter: Project → Vue 3 SFC panels (Tabler classes) + typed reactive state +
// actions, under scaffold/cloudtak/plugin/. Verified in tests with vue-tsc --strict, the same
// gate CloudTAK's build enforces (export/platforms.ts rule). Registration (install(), routes,
// markRaw, home-menu entry) is left to the agent: it depends on the CloudTAK version.

import { bannerShowsTitle } from '../spec/banner';
import { CLOUDTAK_GUIDE_URL } from '../export/platforms';
import { componentSpec } from '../spec/catalog';
import { hiddenOn, withOverrides } from '../spec/overrides';
import { walk } from '../spec/tree';
import { isSegmented, isStacked, isPhoneRow, PHONE, phoneGroups, STYLE_NAMES, styleOn } from '../spec/style';
import type { ContainerNode, ElementNode, Node, Project, Screen, StateField, Style } from '../spec/types';
import {
  bannerOn, bannerPlan, commentSafe, HEADER_NOTE, jsIdent, lookOf, pascal, presentImages, shortName, strLit, upperSnake, xmlEsc, tableColumns,
  type FileMap, type ImagePaths, type ImageRef,
} from './common';

interface Scope {
  /** item variable name at this depth ("item", "item2") */
  v: string;
  field: StateField;
  /** TS prefix for this list's option constants, e.g. TEAM_ */
  prefix: string;
}

interface Ctx {
  p: Project;
  imports: Set<string>;
  scopes: Scope[];
  tabs: string[];
  /** a timer is on this panel: it needs the 1-second `now` clock */
  clock: boolean;
  style: Style | undefined;
}

const T = '  ';
const optName = (prefix: string, key: string) => `${prefix}${upperSnake(key)}_OPTIONS`;
const itemType = (key: string) => `${pascal(key)}Item`;

// ------------------------------------------------------------------ state.ts / actions.ts

function tsType(f: StateField): string {
  switch (f.type) {
    case 'number': return 'number';
    case 'boolean': return 'boolean';
    case 'point': return '{ lat: number; lon: number } | null';
    case 'list': return `${itemType(f.key)}[]`;
    case 'datetime': return 'string';
    default: return 'string';
  }
}
function tsDefault(f: StateField): string {
  const d = f.default;
  switch (f.type) {
    case 'number': return typeof d === 'number' ? String(d) : '0';
    case 'boolean': return d === true ? 'true' : 'false';
    case 'point': return 'null';
    case 'list': return '[]';
    case 'enum': return strLit(typeof d === 'string' && d ? d : f.options?.[0]?.value ?? '');
    default: return strLit(typeof d === 'string' ? d : '');
  }
}

function stateTs(p: Project): string {
  const out: string[] = [
    `// ${HEADER_NOTE}`,
    '// The plugin\'s data fields (ui-spec "state"). localStorage is the offline fallback only: if the plugin',
    '// gets a server side, make the server the source of truth and keep this as a cache.',
    "import { reactive } from 'vue';", '',
    'export interface Option { value: string; label: string; color?: string }', '',
    `export const STORAGE_KEY = ${strLit(`plugin-${shortName(p)}:v1`)};`, '',
  ];
  const options = (fields: StateField[], prefix: string) => {
    for (const f of fields) {
      if (f.type === 'enum' && f.options?.length) {
        out.push(`export const ${optName(prefix, f.key)}: Option[] = [`, ...f.options.map((o) => `${T}{ value: ${strLit(o.value)}, label: ${strLit(o.label)}${o.color ? `, color: ${strLit(o.color)}` : ''} },`), '];');
      }
      if (f.type === 'list') options(f.itemFields ?? [], `${prefix}${upperSnake(f.key)}_`);
    }
  };
  options(p.state, '');
  out.push('');
  const iface = (name: string, fields: StateField[]) => {
    for (const f of fields) if (f.type === 'list') iface(itemType(f.key), f.itemFields ?? []);
    out.push(`export interface ${name} {`);
    for (const f of fields) {
      const doc = [f.label, f.description, f.type === 'contact' ? 'TAK contact UID.' : '', f.type === 'datetime' ? 'ISO date-time; "" = not set.' : '', f.persisted ? 'Remembered.' : ''].filter(Boolean).join(' ');
      if (doc) out.push(`${T}/** ${commentSafe(doc)} */`);
      out.push(`${T}${f.key}: ${tsType(f)};`);
    }
    out.push('}', '');
  };
  iface('PluginState', p.state);
  out.push('function defaults(): PluginState {', `${T}return {`, ...p.state.map((f) => `${T}${T}${f.key}: ${tsDefault(f)},`), `${T}};`, '}', '');
  const persisted = p.state.filter((f) => f.persisted && f.type !== 'list');
  out.push(`const PERSISTED = [${persisted.map((f) => strLit(f.key)).join(', ')}] as const;`, '',
    '/** Defaults first, then remembered values on top, so older snapshots gain new fields */',
    'function load(): PluginState {',
    `${T}const base = defaults();`,
    `${T}try {`,
    `${T}${T}const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<PluginState>;`,
    `${T}${T}for (const k of PERSISTED) if (k in saved) Object.assign(base, { [k]: saved[k] });`,
    `${T}} catch { /* corrupt or blocked storage: start from defaults */ }`,
    `${T}return base;`, '}', '',
    'export const state = reactive<PluginState>(load());', '',
    '/** Write remembered fields. Call after changing one (or watch them). */',
    'export function save(): void {',
    `${T}const out: Partial<PluginState> = {};`,
    `${T}for (const k of PERSISTED) Object.assign(out, { [k]: state[k] });`,
    `${T}try { localStorage.setItem(STORAGE_KEY, JSON.stringify(out)); } catch (e) { console.warn('[plugin-${shortName(p)}] could not save state', e); }`,
    '}', '',
    'export function labelOf(options: Option[], value: string): string {',
    `${T}return options.find((o) => o.value === value)?.label ?? value;`, '}', '',
    'export function colorOf(options: Option[], value: string): string {',
    `${T}return options.find((o) => o.value === value)?.color ?? '#6B7280';`, '}', '',
    'export function fmtPoint(p: { lat: number; lon: number } | null): string {',
    `${T}return p ? \`\${p.lat.toFixed(5)}, \${p.lon.toFixed(5)}\` : 'Not set';`, '}', '',
    '/** Timer text: time since `iso` (elapsed) or until it (countdown) as [-]mm:ss or h:mm:ss; "--:--" when unset */',
    'export function fmtClock(iso: string, now: number, countdown: boolean): string {',
    `${T}const t = Date.parse(iso);`,
    `${T}if (Number.isNaN(t)) return '--:--';`,
    `${T}const ms = countdown ? t - now : now - t;`,
    `${T}const s = Math.floor(Math.abs(ms) / 1000);`,
    `${T}const two = (n: number) => String(n).padStart(2, '0');`,
    `${T}return (ms < 0 ? '-' : '') + (s >= 3600 ? \`\${Math.floor(s / 3600)}:\${two(Math.floor(s / 60) % 60)}:\${two(s % 60)}\` : \`\${two(Math.floor(s / 60))}:\${two(s % 60)}\`);`, '}', '',
    '/** Past the warning point: elapsed >= warnMs, or countdown remaining <= warnMs (warnMs < 0 = only once overdue) */',
    'export function clockOver(iso: string, now: number, countdown: boolean, warnMs: number): boolean {',
    `${T}const t = Date.parse(iso);`,
    `${T}if (Number.isNaN(t)) return false;`,
    `${T}const ms = countdown ? t - now : now - t;`,
    `${T}return countdown ? (warnMs < 0 ? ms < 0 : ms <= warnMs) : warnMs >= 0 && ms >= warnMs;`, '}', '');
  return out.join('\n');
}

/** Item type an action receives when a top-level list triggers it */
function actionItemTypes(p: Project): Map<string, string> {
  const m = new Map<string, string>();
  for (const s of p.screens) for (const n of walk(s.root)) {
    const a = n.on?.itemClick ?? n.on?.rowClick;
    if (a && n.bind && !n.bind.startsWith('$')) m.set(a, itemType(n.bind));
  }
  return m;
}

function actionsTs(p: Project): string {
  const items = actionItemTypes(p);
  const types = [...new Set(items.values())];
  const out = [
    `// ${HEADER_NOTE}`,
    '// One function per action. Each doc comment is the designer\'s description: implement exactly that.',
    ...(types.length ? [`import type { ${types.join(', ')} } from './state';`] : []), '',
    'export const actions = {',
  ];
  for (const a of p.actions) {
    const t = items.get(a.id);
    out.push(`${T}/**`, `${T} * ${commentSafe(a.label)} [${a.kind}${a.params && Object.keys(a.params).length ? `: ${Object.entries(a.params).map(([k, v]) => `${k}=${commentSafe(v)}`).join(', ')}` : ''}]`,
      `${T} * ${commentSafe(a.intent || 'TODO: no description; ask the designer.')}`, `${T} */`,
      `${T}${jsIdent(camelId(a.id))}(${t ? `item: ${t} | null = null` : ''}): void {`,
      `${T}${T}console.warn('[plugin-${shortName(p)}] TODO ${a.id}'${t ? ', item' : ''});`, `${T}},`);
  }
  out.push('};', '');
  return out.join('\n');
}

const camelId = (id: string) => id.replace(/[-_]+([a-zA-Z0-9])/g, (_, c: string) => c.toUpperCase());

// ------------------------------------------------------------------ panels

function resolve(ctx: Ctx, bind: string | undefined): { expr: string; field: StateField; opts?: string } | undefined {
  if (!bind) return undefined;
  if (bind.startsWith('$item.')) {
    const sc = ctx.scopes[ctx.scopes.length - 1];
    const f = sc?.field.itemFields?.find((x) => x.key === bind.slice(6));
    if (!sc || !f) return undefined;
    return { expr: `${sc.v}.${f.key}`, field: f, opts: f.type === 'enum' && f.options?.length ? use(ctx, optName(sc.prefix, f.key)) : undefined };
  }
  const f = ctx.p.state.find((x) => x.key === bind);
  if (!f) return undefined;
  use(ctx, 'state');
  return { expr: `state.${f.key}`, field: f, opts: f.type === 'enum' && f.options?.length ? use(ctx, optName('', f.key)) : undefined };
}
const use = (ctx: Ctx, name: string) => (ctx.imports.add(name), name);

function display(ctx: Ctx, r: { expr: string; field: StateField; opts?: string }): string {
  switch (r.field.type) {
    case 'enum': return r.opts ? `${use(ctx, 'labelOf')}(${r.opts}, ${r.expr})` : r.expr;
    case 'boolean': return `${r.expr} ? 'Yes' : 'No'`;
    case 'point': return `${use(ctx, 'fmtPoint')}(${r.expr})`;
    case 'list': return `${r.expr}.length + ' items'`;
    default: return r.expr;
  }
}

function cond(ctx: Ctx, n: Node): string | undefined {
  const v = n.visibleWhen;
  if (!v) return undefined;
  const r = resolve(ctx, v.key);
  if (!r) return undefined;
  const t = r.field.type;
  const truthy = t === 'list' ? `${r.expr}.length > 0` : `!!${r.expr}`;
  if (v.op === 'truthy') return truthy;
  if (v.op === 'falsy') return `!(${truthy})`;
  const lit = t === 'number' ? String(Number(v.value)) : t === 'boolean' ? String(v.value === true || v.value === 'true') : strLit(String(v.value));
  return `${r.expr} ${v.op === 'eq' ? '===' : '!=='} ${lit}`;
}

const on = (ctx: Ctx, actionId: string | undefined, arg = '') => (actionId ? `${use(ctx, 'actions')}.${jsIdent(camelId(actionId))}(${arg})` : undefined);
/** Template text and attribute values. Braces become entities so designer text can't open a
 *  {{ }} interpolation; Vue decodes them back when it renders, in text and attributes alike. */
const esc = (s: unknown) => xmlEsc(String(s ?? '')).replace(/\{/g, '&#123;').replace(/\}/g, '&#125;');

function node(ctx: Ctx, raw: Node, ind: string): string[] {
  const n = withOverrides(raw, 'cloudtak');
  if (hiddenOn(n, 'cloudtak')) return [`${ind}<!-- #${n.id} is hidden on CloudTAK -->`];
  const vIf = cond(ctx, n);
  const attrs = (cls: string, extra = '') => `class="${cls}" data-id="${n.id}"${vIf ? ` v-if="${esc(vIf)}"` : ''}${extra}`;
  return n.kind === 'container' ? container(ctx, n, ind, attrs) : element(ctx, n, ind, attrs);
}

function kids(ctx: Ctx, c: ContainerNode, ind: string): string[] {
  if (ctx.style !== 'phone' || ctx.scopes.length) return c.children.flatMap((ch) => node(ctx, ch, ind));
  // phone style: neighboring fields share a group, which takes the place of the design's own dividers
  return phoneGroups(c, 'cloudtak').flatMap((g) => {
    const shown = g.find((ch) => !hiddenOn(withOverrides(ch, 'cloudtak'), 'cloudtak'));
    if (shown?.type === 'divider') return [];
    if (!shown || !isPhoneRow(shown)) return g.flatMap((ch) => node(ctx, ch, ind));
    return [`${ind}<div class="takui-group">`, ...g.flatMap((ch) => node(ctx, ch, ind + T)), `${ind}</div>`];
  });
}

function container(ctx: Ctx, c: ContainerNode, ind: string, attrs: (cls: string, extra?: string) => string): string[] {
  const gap = typeof c.props.gap === 'number' ? c.props.gap : 8;
  const i2 = ind + T;
  switch (c.type) {
    case 'stack':
      return [`${ind}<div ${attrs('d-flex flex-column', ` style="gap: ${gap}px"`)}>`, ...kids(ctx, c, i2), `${ind}</div>`];
    case 'row': {
      const align = ({ start: 'align-items-start', center: 'align-items-center', end: 'align-items-end', stretch: 'align-items-stretch' } as Record<string, string>)[String(c.props.align ?? 'center')];
      return [`${ind}<div ${attrs(`d-flex ${align}${c.props.wrap ? ' flex-wrap' : ''}`, ` style="gap: ${gap}px"`)}>`, ...kids(ctx, c, i2), `${ind}</div>`];
    }
    case 'grid': {
      const cols = Math.max(1, Math.min(6, Math.round(Number(c.props.columns ?? 2)) || 2));
      return [`${ind}<div ${attrs('', ` style="display: grid; grid-template-columns: repeat(${cols}, minmax(0, 1fr)); gap: ${gap}px"`)}>`, ...kids(ctx, c, i2), `${ind}</div>`];
    }
    case 'section':
      return [`${ind}<div ${attrs('card')}>`,
        ...(c.props.title ? [`${i2}<div class="card-header"><h3 class="card-title">${esc(c.props.title)}</h3></div>`] : []),
        `${i2}<div class="card-body d-flex flex-column" style="gap: ${gap}px">`, ...kids(ctx, c, i2 + T), `${i2}</div>`, `${ind}</div>`];
    case 'collapsible':
      return [`${ind}<details ${attrs('card')}${c.props.startOpen === false ? '' : ' open'}>`,
        `${i2}<summary class="card-header fw-bold">${esc(c.props.title)}</summary>`,
        `${i2}<div class="card-body d-flex flex-column" style="gap: ${gap}px">`, ...kids(ctx, c, i2 + T), `${i2}</div>`, `${ind}</details>`];
    case 'scroll':
      return [`${ind}<div ${attrs('overflow-auto d-flex flex-column', ` style="max-height: 70vh; gap: ${gap}px"`)}>`, ...kids(ctx, c, i2), `${ind}</div>`];
    case 'tabs': {
      ctx.tabs.push(c.id);
      const key = `tabs['${c.id}']`;
      return [`${ind}<div ${attrs('')}>`,
        `${i2}<ul class="nav nav-tabs mb-2">`,
        ...c.children.map((t, i) => `${i2}${T}<li class="nav-item"><a href="#" class="nav-link" :class="{ active: ${key} === ${i} }" @click.prevent="${key} = ${i}">${esc(t.props.title ?? `Tab ${i + 1}`)}</a></li>`),
        `${i2}</ul>`,
        ...c.children.flatMap((t, i) => [`${i2}<template v-if="${key} === ${i}">`, ...node(ctx, t, i2 + T), `${i2}</template>`]),
        `${ind}</div>`];
    }
    case 'list':
      return list(ctx, c, ind, attrs);
  }
}

function list(ctx: Ctx, c: ContainerNode, ind: string, attrs: (cls: string, extra?: string) => string): string[] {
  const r = resolve(ctx, c.bind);
  if (!r || r.field.type !== 'list') return [`${ind}<!-- TODO #${c.id}: bound to "${c.bind ?? ''}", which isn't a list -->`];
  const depth = ctx.scopes.length + 1;
  const v = depth === 1 ? 'item' : `item${depth}`;
  const parentPrefix = ctx.scopes[ctx.scopes.length - 1]?.prefix ?? '';
  const scope: Scope = { v, field: r.field, prefix: `${parentPrefix}${upperSnake(r.field.key)}_` };
  const click = on(ctx, c.on?.itemClick, depth === 1 ? v : '');
  ctx.scopes.push(scope);
  const row = kids(ctx, c, ind + T + T);
  ctx.scopes.pop();
  return [
    `${ind}<div ${attrs('list-group')}>`,
    `${ind}${T}<div v-for="(${v}, i${depth}) in ${r.expr}" :key="i${depth}" class="list-group-item${click ? ' list-group-item-action' : ''}"${click ? ` role="button" @click="${click}"` : ''}>`,
    ...row,
    `${ind}${T}</div>`,
    `${ind}${T}<div v-if="${r.expr}.length === 0" class="list-group-item text-secondary fst-italic">${esc(c.props.emptyText ?? 'Nothing here yet')}</div>`,
    `${ind}</div>`,
  ];
}

function labelWrap(ctx: Ctx, n: ElementNode, ind: string, attrs: (cls: string, extra?: string) => string, inner: (i: string) => string[]): string[] {
  const label = typeof n.props.label === 'string' && n.props.label ? n.props.label : undefined;
  if (!label) return inner(ind);
  return [`${ind}<div ${attrs(ctx.style ? `takui-field${isStacked(n) ? ' stacked' : ''}` : '')}>`, `${ind}${T}<label class="form-label">${esc(label)}</label>`, ...inner(ind + T), `${ind}</div>`];
}

function element(ctx: Ctx, n: ElementNode, ind: string, attrs: (cls: string, extra?: string) => string): string[] {
  const p = n.props;
  const r = resolve(ctx, n.bind);
  const labelled = typeof p.label === 'string' && !!p.label && !['checkbox', 'toggle'].includes(n.type);
  // when labelled, the wrapper carries data-id / v-if; the control itself stays plain
  const self = (cls: string, extra = '') => (labelled ? `class="${cls}"${extra}` : attrs(cls, extra));
  const model = r && (r.field.type !== 'list') ? ` v-model${r.field.type === 'number' ? '.number' : ''}="${r.expr}"` : '';
  const change = on(ctx, n.on?.change);
  const changeAttr = change ? ` @change="${change}"` : '';
  const spec = componentSpec('element', n.type);
  const approx = spec?.support.cloudtak === 'approx' ? [`${ind}<!-- ${commentSafe(`${spec.label}: approximated with standard controls; refine to match the mockup.`)} -->`] : [];
  const btnClass = `btn ${({ primary: 'btn-primary', secondary: 'btn-outline-secondary', danger: 'btn-danger', subtle: 'btn-ghost-primary' } as Record<string, string>)[String(p.style ?? 'primary')]}${p.fullWidth ? ' w-100' : ''}`;
  const click = (id?: string) => (on(ctx, id) ? ` @click="${on(ctx, id)}"` : '');
  const L = (s: string) => [s];
  let out: string[];
  switch (n.type) {
    case 'heading': out = L(`${ind}<h${Number(p.level ?? 2) + 1} ${self('m-0')}>${esc(p.text)}</h${Number(p.level ?? 2) + 1}>`); break;
    case 'label': out = L(`${ind}<div ${self(p.muted ? 'text-secondary' : '')}>${r ? `{{ ${esc(display(ctx, r))} }}` : esc(p.text)}</div>`); break;
    case 'button': out = L(`${ind}<button type="button" ${self(btnClass)}${click(n.on?.click)}>${esc(p.text)}</button>`); break;
    case 'icon-button': out = L(`${ind}<button type="button" ${self('btn btn-icon', ` title="${esc(p.tooltip)}" aria-label="${esc(p.tooltip)}"`)}${click(n.on?.click)}><!-- TODO icon: ${commentSafe(String(p.icon))} -->◆</button>`); break;
    case 'text-input': case 'coordinate-field':
      out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<input type="text" ${self(`form-control${n.type === 'coordinate-field' ? ' font-monospace' : ''}`, `${p.placeholder ? ` placeholder="${esc(p.placeholder)}"` : ''}${p.readOnly ? ' readonly' : ''}`)}${r?.field.type === 'point' ? ` :value="${esc(display(ctx, r))}"` : model}${changeAttr}>`]);
      break;
    case 'number-input': out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<input type="number" ${self('form-control', `${p.min !== undefined ? ` min="${p.min}"` : ''}${p.max !== undefined ? ` max="${p.max}"` : ''}`)}${model}${changeAttr}>`]); break;
    case 'text-area': out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<textarea ${self('form-control', ` rows="${Number(p.rows ?? 3)}"${p.placeholder ? ` placeholder="${esc(p.placeholder)}"` : ''}`)}${model}${changeAttr}></textarea>`]); break;
    case 'dropdown': {
      const opts = r?.opts ? `<option v-for="o in ${r.opts}" :key="o.value" :value="o.value">{{ o.label }}</option>`
        : (Array.isArray(p.options) ? (p.options as string[]) : []).map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join('');
      out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<select ${self('form-select')}${model}${changeAttr}>${opts}</select>`]);
      break;
    }
    case 'checkbox': case 'toggle':
      out = L(`${ind}<label ${self(`form-check${n.type === 'toggle' ? ' form-switch' : ''}`)}><input class="form-check-input" type="checkbox"${r?.field.type === 'boolean' ? model : ''}${changeAttr}><span class="form-check-label">${esc(p.label)}</span></label>`);
      break;
    case 'radio-group': {
      const name = `radio-${n.id}`;
      const opts = r?.opts
        ? [`<label v-for="o in ${r.opts}" :key="o.value" class="form-check${p.horizontal ? ' form-check-inline' : ''}"><input class="form-check-input" type="radio" name="${name}" :value="o.value"${model}${changeAttr}><span class="form-check-label">{{ o.label }}</span></label>`]
        : (Array.isArray(p.options) ? (p.options as string[]) : []).map((o) => `<label class="form-check${p.horizontal ? ' form-check-inline' : ''}"><input class="form-check-input" type="radio" name="${name}" value="${esc(o)}"${model}${changeAttr}><span class="form-check-label">${esc(o)}</span></label>`);
      out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<div ${self(!ctx.style ? '' : `takui-radio${ctx.style === 'phone' && isSegmented(n, r?.field.options ?? (Array.isArray(p.options) ? (p.options as string[]) : []).map((label) => ({ label }))) ? ' seg' : ''}`)}>`, ...opts.map((o) => `${i}${T}${o}`), `${i}</div>`]);
      break;
    }
    case 'slider': out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<input type="range" ${self('form-range', ` min="${Number(p.min ?? 0)}" max="${Number(p.max ?? 100)}" step="${Number(p.step ?? 1)}"`)}${model}${changeAttr}>`]); break;
    case 'datetime': {
      const type = ({ date: 'date', time: 'time' } as Record<string, string>)[String(p.mode)] ?? 'datetime-local';
      out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<input type="${type}" ${self('form-control')}${model}${changeAttr}>`]);
      break;
    }
    case 'color-picker': out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<input type="color" ${self('form-control form-control-color')}${model}${changeAttr}>`]); break;
    case 'image': out = L(`${ind}<div ${self('border rounded d-flex align-items-center justify-content-center text-secondary', ` style="height: ${Number(p.height ?? 96)}px" role="img" aria-label="${esc(p.alt)}"`)}><!-- TODO image: ${commentSafe(String(p.hint ?? p.alt))} -->${esc(p.alt)}</div>`); break;
    case 'divider': out = L(`${ind}<hr ${self('my-1')}>`); break;
    case 'progress': out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<div ${self('progress')}><div class="progress-bar${r ? '' : ' progress-bar-indeterminate'}"${r ? ` :style="{ width: (${r.expr} / ${Number(p.max ?? 100)}) * 100 + '%' }"` : ''}></div></div>`]); break;
    case 'status-badge':
      out = L(r?.opts ? `${ind}<span ${self(`badge text-white${p.size === 'large' ? ' fs-4' : ''}`)} :style="{ background: ${use(ctx, 'colorOf')}(${r.opts}, ${r.expr}) }">{{ ${esc(display(ctx, r))} }}</span>` : `${ind}<span ${self('badge')}>Status</span>`);
      break;
    case 'empty-state': out = L(`${ind}<div ${self('empty py-3')}><p class="empty-title">${esc(p.text)}</p></div>`); break;
    case 'alert': out = L(`${ind}<div ${self(`alert alert-${esc(p.tone ?? 'info')} mb-0`, ' role="alert"')}>${r ? `{{ ${esc(display(ctx, r))} }}` : esc(p.text)}</div>`); break;
    case 'stat':
      out = L(`${ind}<div ${self('card card-sm text-center p-2')}><div class="h2 m-0">${r ? `{{ ${esc(display(ctx, r))} }}` : '—'}${p.unit ? `<small class="text-secondary ms-1">${esc(p.unit)}</small>` : ''}</div><div class="text-secondary small">${esc(p.caption)}</div></div>`);
      break;
    case 'timer': {
      if (r?.field.type !== 'datetime') { out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<div ${self('h2 m-0 font-monospace')}>--:--</div>`]); break; }
      ctx.clock = true;
      const cd = p.mode === 'countdown';
      const warn = typeof p.warnMinutes === 'number' ? Math.round(p.warnMinutes * 60000) : -1;
      out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<div ${self('h2 m-0 font-monospace')} :class="{ 'text-danger': ${use(ctx, 'clockOver')}(${esc(r.expr)}, now, ${cd}, ${warn}) }">{{ ${use(ctx, 'fmtClock')}(${esc(r.expr)}, now, ${cd}) }}</div>`]);
      break;
    }
    case 'loading': out = L(`${ind}<div ${self('d-flex align-items-center gap-2 text-secondary')}><span class="spinner-border spinner-border-sm" role="status"></span>${esc(p.text ?? 'Loading…')}</div>`); break;
    case 'table': {
      const cols = tableColumns(p);
      const lr = r?.field.type === 'list' ? r : undefined;
      const row = on(ctx, n.on?.rowClick, 'row');
      const itemOpt = (col: string) => {
        const f = lr?.field.itemFields?.find((x) => x.key === col);
        return f?.type === 'enum' && f.options?.length ? `${use(ctx, 'labelOf')}(${use(ctx, optName(`${upperSnake(lr!.field.key)}_`, col))}, row.${col})` : `row.${col}`;
      };
      out = !lr ? L(`${ind}<!-- TODO #${n.id}: table isn't bound to a list -->`) : [
        `${ind}<table ${self('table table-sm table-hover')}>`,
        `${ind}${T}<thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>`,
        `${ind}${T}<tbody>`,
        `${ind}${T}${T}<tr v-for="(row, ri) in ${lr.expr}" :key="ri"${row ? ` role="button" @click="${row}"` : ''}>${cols.map((c) => `<td>{{ ${esc(itemOpt(c))} }}</td>`).join('')}</tr>`,
        `${ind}${T}${T}<tr v-if="${lr.expr}.length === 0"><td colspan="${Math.max(1, cols.length)}" class="text-secondary fst-italic">${esc(p.emptyText ?? 'No rows')}</td></tr>`,
        `${ind}${T}</tbody>`, `${ind}</table>`];
      break;
    }
    case 'map-point-picker':
      out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<div ${self('input-group')}>`, `${i}${T}<input type="text" class="form-control" readonly${r ? ` :value="${esc(display(ctx, r))}"` : ' value="Not set"'}>`,
        `${i}${T}<button type="button" class="btn btn-outline-primary"${click(n.on?.change)}>${esc(p.buttonText ?? 'Pick on map')}</button>`, `${i}</div>`]);
      break;
    case 'contact-picker': case 'cot-type-picker':
      out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<!-- TODO #${n.id}: populate from CloudTAK's ${n.type === 'contact-picker' ? 'contacts' : 'CoT type list'} -->`, `${i}<select ${self('form-select')}${r && r.field.type !== 'list' && r.field.type !== 'point' ? model : ''}${changeAttr}><option value="">Choose…</option></select>`]);
      break;
    case 'callsign': out = L(`${ind}<span ${self('fw-bold')}>${r ? `{{ ${esc(display(ctx, r))} }}` : '<!-- TODO: this user\'s callsign -->Callsign'}</span>`); break;
    case 'map-item-ref': out = L(`${ind}<button type="button" ${self('btn btn-outline-secondary')}${click(n.on?.click)}>${esc(p.label || 'Map item')}${r ? ` {{ ${esc(display(ctx, r))} }}` : ''}</button>`); break;
    case 'open-on-map': out = L(`${ind}<button type="button" ${self('btn btn-outline-secondary')}><!-- TODO: fly the map to ${r ? esc(r.expr) : 'the location'} -->${esc(p.text ?? 'Show on map')}</button>`); break;
    case 'data-package-attach': out = labelWrap(ctx, n, ind, attrs, (i) => [`${i}<input type="file" ${self('form-control')}${changeAttr}>`]); break;
    case 'chat-send':
      out = L(`${ind}<div ${self('input-group')}><input type="text" class="form-control" placeholder="${esc(p.placeholder ?? 'Message')}"><button type="button" class="btn btn-primary"${click(n.on?.send)}>Send</button></div>`);
      break;
    default: out = L(`${ind}<!-- TODO unknown component ${esc(n.type)} (#${n.id}) -->`);
  }
  return [...approx, ...out];
}

// ------------------------------------------------------------------ look: icon, colors, banner

/** Uploaded pictures under plugin/assets/ (Vite bundles them via new URL(..., import.meta.url)) */
export function cloudtakImages(p: Project): ImagePaths {
  return presentImages(p, { icon: 'plugin/assets/icon.png', 'banner-left': 'plugin/assets/banner-left.png', 'banner-right': 'plugin/assets/banner-right.png' });
}
const assetName = (ref: ImageRef) => `${ref}.png`;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ');

/** Scoped class on every panel root when the project has colors or a banner */
const lookClass = (p: Project) => `plugin-${shortName(p)}`;
const styled = (p: Project) => !!(Object.keys(lookOf(p)).length || p.banner || p.theme?.style);

/** The rules behind a designer's style (spec/style.ts). Rounded tints from the text color, so it follows CloudTAK's theme. */
function styleCss(p: Project, c: string): string[] {
  const style = p.theme?.style;
  if (!style) return [];
  const l = lookOf(p);
  const tint = (pct: number) => `color-mix(in srgb, currentColor ${pct}%, transparent)`;
  if (style === 'rounded') {
    return ['/* Style: Rounded */',
      `${c} .btn { border-radius: 999px; min-height: 44px; padding-inline: 20px; font-weight: 600; }`,
      `${c} .btn-icon { padding-inline: 0; min-width: 44px; }`,
      `${c} :is(.btn-outline-secondary, .btn-outline-primary) { border-color: transparent; background: ${tint(15)}; color: inherit; }`,
      `${c} .takui-radio { display: flex; flex-wrap: wrap; gap: 8px; } ${c} .takui-radio .form-check { display: flex; align-items: center; gap: 8px; min-height: 40px; margin: 0; padding: 0 14px 0 12px; border-radius: 999px; background: ${tint(9)}; } ${c} .takui-radio .form-check-input { float: none; margin: 0; }`,
      `${c} :is(.form-control, .form-select) { border-color: transparent; border-radius: 14px; min-height: 44px; padding-inline: 14px; background-color: ${tint(9)}; }`,
      `${c} .form-select { padding-inline-end: 36px; }`,
      `${c} .input-group { gap: 8px; } ${c} .input-group > :is(.btn, .form-control) { border-radius: 999px !important; }`,
      `${c} .card { border-color: transparent; border-radius: 20px; background: ${tint(6)}; box-shadow: none; }`,
      `${c} .card-header { border-bottom: 0; padding-bottom: 0; }`,
      `${c} :is(.alert, .list-group) { border-radius: 14px; }`,
      `${c} .badge { border-radius: 999px; padding: 6px 12px; }`];
  }
  return ['/* Style: Phone style */',
    `${c} {`, `  --tblr-primary: ${l.accent ?? PHONE.accent};`, `  --tblr-primary-rgb: ${rgb(l.accent ?? PHONE.accent)};`,
    `  --tblr-body-color: ${PHONE.fg};`, `  --tblr-secondary-color: ${PHONE.muted};`, `  --tblr-border-color: ${PHONE.line};`,
    '  color-scheme: dark;', `  background: ${PHONE.bg}; color: ${PHONE.fg}; font-size: 15px;`, '}',
    `${c} .takui-panel, ${c}.takui-panel { padding: 14px !important; }`,
    `${c} .text-secondary { color: ${PHONE.muted} !important; }`,
    `${c} .btn { min-height: 48px; border-radius: 12px; font-weight: 600; }`,
    ...(l.primary ? [] : [`${c} .btn-primary { background: ${PHONE.primary}; border-color: ${PHONE.primary}; color: #fff; }`]),
    `${c} .btn-danger { background: ${PHONE.danger}; border-color: ${PHONE.danger}; color: #fff; }`,
    `${c} :is(.btn-outline-secondary, .btn-outline-primary, .btn-icon) { border-color: transparent; background: ${PHONE.button}; color: ${PHONE.fg}; }`,
    `${c} :is(.form-control, .form-select) { border: 0; border-radius: 10px; background-color: ${PHONE.group}; color: ${PHONE.fg}; }`,
    `${c} .form-control::placeholder { color: ${PHONE.placeholder}; } ${c} option { background: ${PHONE.group}; color: ${PHONE.fg}; }`,
    `${c} .card { border: 0; background: none; box-shadow: none; } ${c} .card-body { padding: 0; }`,
    `${c} .card-header { border: 0; padding: 0 14px 6px; min-height: 0; } ${c} :is(.card-title, summary.card-header) { font-size: 14px; font-weight: 500 !important; color: ${PHONE.muted}; }`,
    `${c} .card-sm { padding: 10px !important; border-radius: 12px; background: ${PHONE.group}; }`,
    `${c} .badge { border-radius: 7px; padding: 6px 10px; } ${c} .alert { border: 0; border-radius: 12px; }`,
    '/* a group of rows: each row draws its hairline just above itself, so the first visible one has none */',
    `${c} :is(.takui-group, .list-group) { overflow: hidden; border-radius: 12px; background: ${PHONE.group}; } ${c} .takui-group:empty { display: none; }`,
    `${c} .takui-group > *, ${c} .list-group > .list-group-item { box-sizing: border-box; min-height: 48px; margin: 0; padding: 0 14px; border: 0; background: none; color: inherit; box-shadow: 0 -1px 0 ${PHONE.line}; }`,
    `${c} .list-group > .list-group-item { padding-block: 10px; } ${c} .list-group-item :is(.form-control, .form-select) { background-color: ${PHONE.button}; }`,
    '/* label on the left, value on the right */',
    `${c} .takui-group > .takui-field { display: flex; align-items: center; justify-content: space-between; gap: 14px; }`,
    `${c} .takui-group .form-label { flex: none; margin: 0; font-size: 15px; font-weight: 400; color: ${PHONE.fg}; }`,
    `${c} .takui-group :is(.form-control, .form-select) { flex: 1; min-width: 0; min-height: 48px; padding-block: 0; padding-inline-start: 0; border-radius: 0; background-color: transparent; color: ${PHONE.muted}; text-align: right; box-shadow: none; }`,
    `${c} .takui-group .form-control { padding-inline-end: 0; } ${c} .takui-group .form-control-color { flex: none; width: 48px; min-height: 30px; }`,
    `${c} .takui-group > .form-control { padding-inline: 14px; }`,
    `${c} .takui-group > .form-check { display: flex; align-items: center; gap: 10px; } ${c} .takui-group > .form-check .form-check-input { float: none; margin: 0; flex: none; }`,
    `${c} .takui-group > .form-switch { flex-direction: row-reverse; justify-content: space-between; }`,
    `${c} .form-switch .form-check-input:checked { background-color: ${PHONE.on}; border-color: ${PHONE.on}; }`,
    '/* values that need the width sit under the label */',
    `${c} .takui-group > .stacked { display: block; position: relative; padding: 12px 14px; }`,
    `${c} .takui-group .stacked .form-control { display: block; min-height: 0; padding-top: 4px; text-align: left; }`,
    `${c} .takui-group .stacked .input-group .btn { position: absolute; right: 0; top: -28px; min-height: 40px; padding: 0; background: none; color: ${l.accent ?? PHONE.accent}; }`,
    `${c} .takui-group .form-control::file-selector-button { margin: 0 12px 0 0; padding: 0; border: 0; background: none; color: ${l.accent ?? PHONE.accent}; }`,
    '/* a few short choices become one bar */',
    `${c} .takui-radio.seg { display: flex; margin-top: 8px; padding: 3px; border-radius: 9px; background: ${PHONE.segment}; }`,
    `${c} .takui-radio.seg .form-check { flex: 1; display: flex; align-items: center; justify-content: center; min-height: 34px; margin: 0; padding: 0 6px; border-radius: 7px; font-size: 14px; cursor: pointer; }`,
    `${c} .takui-radio.seg .form-check-input { position: absolute; opacity: 0; pointer-events: none; }`,
    `${c} .takui-radio.seg .form-check:has(:checked) { background: ${PHONE.thumb}; font-weight: 600; } ${c} .takui-radio.seg .form-check:has(:focus-visible) { outline: 2px solid ${PHONE.accent}; }`];
}

/** The designer's colors as Tabler variables, scoped to the plugin's panels. Values are validated #RRGGBB. */
function lookCss(p: Project): string {
  const l = lookOf(p);
  const b = bannerPlan(p);
  const c = `.${lookClass(p)}`;
  const out = [`/* ${HEADER_NOTE} */`, '/* The designer\'s colors (ui-spec "theme"), scoped to this plugin\'s panels. Unset roles keep CloudTAK\'s own. */', `${c} {`];
  if (l.accent) out.push(`  /* Highlight: focus rings, checked inputs, active tabs, progress bars, links */`, `  --tblr-primary: ${l.accent};`, `  --tblr-primary-rgb: ${rgb(l.accent)};`);
  if (l.header) out.push('  /* Title bar: use for the panel header if the plugin draws one */', `  --plugin-header: ${l.header};`, `  --plugin-header-fg: ${l.headerText};`);
  if (b) out.push(`  --plugin-banner-bg: ${b.bg ?? 'var(--tblr-bg-surface-secondary, #1b2434)'};`, `  --plugin-banner-fg: ${b.fg ?? 'inherit'};`);
  out.push('}');
  if (l.primary) {
    out.push('/* Main buttons (style "primary") */', `${c} .btn-primary {`,
      `  --tblr-btn-bg: ${l.primary};`, `  --tblr-btn-border-color: ${l.primary};`, `  --tblr-btn-color: ${l.primaryText};`,
      `  --tblr-btn-hover-bg: ${l.primary};`, `  --tblr-btn-hover-border-color: ${l.primary};`, `  --tblr-btn-hover-color: ${l.primaryText};`,
      `  --tblr-btn-active-bg: ${l.primary};`, `  --tblr-btn-active-color: ${l.primaryText};`, '}');
  }
  if (b) {
    out.push(`${c} .plugin-banner {`, '  display: flex; align-items: center; gap: 8px; padding: 8px;',
      '  background: var(--plugin-banner-bg); color: var(--plugin-banner-fg);',
      `  border-bottom: 2px solid ${l.accent ?? 'var(--tblr-primary)'};`, '}',
      `${c} .plugin-banner img { height: 44px; width: auto; max-width: 132px; object-fit: contain; }`,
      `${c} .plugin-banner .plugin-banner-text { flex: 1; min-width: 0; text-align: ${b.align}; }`,
      `${c} .plugin-banner .plugin-banner-title { font-size: 1.15rem; font-weight: 700; line-height: 1.2; }`,
      `${c} .plugin-banner .plugin-banner-subtitle { font-size: .8rem; opacity: .85; }`);
  }
  out.push(...styleCss(p, c));
  return out.join('\n') + '\n';
}

function bannerVue(p: Project): string {
  const b = bannerPlan(p)!;
  const imgs: string[] = [];
  const logo = (ref: ImageRef | undefined) => {
    if (!ref) return [];
    const v = ref === 'icon' ? 'iconUrl' : ref === 'banner-left' ? 'leftUrl' : 'rightUrl';
    if (!imgs.includes(v)) imgs.push(v);
    return [`${T}${T}<img :src="${v}" alt="">`];
  };
  const url = (v: string) => `const ${v} = new URL('../assets/${assetName(v === 'iconUrl' ? 'icon' : v === 'leftUrl' ? 'banner-left' : 'banner-right')}', import.meta.url).href;`;
  const tpl = [
    '<template>',
    `${T}<div class="plugin-banner">`,
    ...logo(b.left),
    `${T}${T}<div class="plugin-banner-text">`,
    `${T}${T}${T}<div v-if="showTitle" class="plugin-banner-title">${esc(b.title)}</div>`,
    ...(b.subtitle ? [`${T}${T}${T}<div class="plugin-banner-subtitle">${esc(b.subtitle)}</div>`] : []),
    `${T}${T}</div>`,
    ...logo(b.right),
    `${T}</div>`,
    '</template>', '',
  ];
  return [...tpl, '<script setup lang="ts">', `// The plugin's banner (ui-spec "banner"). ${HEADER_NOTE}`,
    '/** false where the panel\'s title bar already shows the same name */', 'withDefaults(defineProps<{ showTitle?: boolean }>(), { showTitle: true });', ...imgs.map(url), '</script>', ''].join('\n');
}

function panelVue(p: Project, s: Screen): string {
  const ctx: Ctx = { p, imports: new Set(), scopes: [], tabs: [], clock: false, style: styleOn(p, s, 'cloudtak') };
  const banner = bannerOn(p, s, 'cloudtak');
  const body = node(ctx, s.root, T + T);
  const stateImports = [...ctx.imports].filter((x) => x !== 'actions').sort();
  const script = ["<script setup lang=\"ts\">", `// Screen "${commentSafe(s.title)}" (#${s.id}). ${HEADER_NOTE}`];
  const vue = [...(ctx.clock ? ['onUnmounted'] : []), ...(ctx.tabs.length ? ['reactive'] : []), ...(ctx.clock ? ['ref'] : [])];
  if (vue.length) script.push(`import { ${vue.join(', ')} } from 'vue';`);
  if (stateImports.length) script.push(`import { ${stateImports.join(', ')} } from '../state';`);
  if (ctx.imports.has('actions')) script.push("import { actions } from '../actions';");
  if (banner) script.push("import PluginBanner from './PluginBanner.vue';");
  if (ctx.tabs.length) script.push('', '/** active tab index per tabs block */', `const tabs = reactive<Record<string, number>>({ ${ctx.tabs.map((t) => `'${t}': 0`).join(', ')} });`);
  if (ctx.clock) {
    script.push('', '/** one shared 1-second clock for every timer on this panel */', 'const now = ref(Date.now());',
      'const clock = window.setInterval(() => { now.value = Date.now(); }, 1000);', 'onUnmounted(() => window.clearInterval(clock));');
  }
  // "</script" anywhere inside the block (even in a comment) would end it early
  const scriptBody = script.map((l, i) => (i ? l.replace(/<\//g, '<\\/') : l));
  scriptBody.push('</script>');
  return [
    '<template>',
    ...(banner ? [`${T}<div class="${lookClass(p)}">`, `${T}<PluginBanner${bannerShowsTitle(p, s, 'cloudtak') ? '' : ' :show-title="false"'} />`] : []),
    `${T}<div class="takui-panel p-2${styled(p) && !banner ? ` ${lookClass(p)}` : ''}">`,
    `${T}${T}<!-- ${commentSafe(s.title)} -->`,
    ...body,
    `${T}</div>`,
    ...(banner ? [`${T}</div>`] : []),
    '</template>', '',
    ...scriptBody, '',
    ...(styled(p) ? ['<style src="../look.css"></style>', ''] : []),
  ].join('\n');
}

export function emitCloudtak(p: Project): FileMap {
  const files: FileMap = {
    'plugin/state.ts': stateTs(p),
    'plugin/actions.ts': actionsTs(p),
  };
  const lines: string[] = [];
  if (styled(p)) files['plugin/look.css'] = lookCss(p);
  if (p.banner) files['plugin/components/PluginBanner.vue'] = bannerVue(p);
  const images = cloudtakImages(p);
  for (const s of p.screens) {
    const name = `${pascal(s.id)}Panel.vue`;
    files[`plugin/components/${name}`] = panelVue(p, s);
    lines.push(`- **${s.title}** (${s.surface}) → \`components/${name}\`${p.entry.openScreen === s.id ? ' (opened from the home-menu entry)' : ''}`);
  }
  files['SCAFFOLD.md'] = [
    `# CloudTAK scaffold: ${p.meta.name}`, '', HEADER_NOTE, '',
    `Copy \`plugin/\` into [\`template/plugin/\`](${CLOUDTAK_GUIDE_URL}/tree/main/template) of the`,
    `[CloudTAK plugin guide](${CLOUDTAK_GUIDE_URL}). Read its [AGENTS.md](${CLOUDTAK_GUIDE_URL}/blob/main/AGENTS.md)`,
    `first, and [what changed in CloudTAK 14](${CLOUDTAK_GUIDE_URL}/blob/main/docs/00-cloudtak-14.md). Then:`, '',
    '1. Register a route per panel in the plugin class\'s `install()` (never in enable/disable), wrap components in `markRaw()`,',
    `   and namespace keys and routes (\`plugin-${shortName(p)}\`).`,
    '2. Add the home-menu entry for the launch button "' + p.entry.label + '".',
    '3. Implement `actions.ts`: each doc comment is the designer\'s description. Call `save()` after changing a remembered field.',
    '4. Must pass `vue-tsc --noEmit` and `eslint`, or CloudTAK\'s build fails. The builder\'s tests run vue-tsc --strict on this output.',
    ...(images.icon ? ['5. **Launch icon:** `assets/icon.png` is the designer\'s icon. Use it for the home-menu entry (e.g. `new URL(\'./assets/icon.png\', import.meta.url).href`) instead of a stock Tabler icon.'] : []),
    ...(p.theme?.style ? [`${images.icon ? 6 : 5}. **Style: ${STYLE_NAMES[p.theme.style]}.** Its rules are in \`look.css\`, scoped to \`.${lookClass(p)}\`, and every panel includes them. Keep the panels' class names on anything you add so it matches.`] : []),
    ...(Object.keys(lookOf(p)).length || p.banner ? [`${(images.icon ? 6 : 5) + (p.theme?.style ? 1 : 0)}. **Colors${p.banner ? ' and banner' : ''}:** \`look.css\` holds the designer's colors as Tabler variables scoped to \`.${lookClass(p)}\`; every panel includes it.${p.banner ? ' `components/PluginBanner.vue` is the banner; the screens that show it render it above their content.' : ''}`] : []),
    '',
    `To install it, use the template's \`install.sh\` ([steps](${CLOUDTAK_GUIDE_URL}/blob/main/docs/04-build-install-deploy.md)).`,
    '',
    '## Screens', '', ...lines, '',
  ].join('\n');
  return files;
}
