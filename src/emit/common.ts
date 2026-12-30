// Shared helpers for the code emitters (PLAN.md Phase 3). Emitters are pure functions
// Project → { path: contents }. They read the catalog for meaning and spec/overrides for
// per-target views, and must be deterministic (snapshot-tested, compiled in tests).

import { bannerPlaced, bannerShowsTitle, bannerTitle } from '../spec/banner';
import { textOn } from '../spec/color';
import { walk } from '../spec/tree';
import { STYLES, type Project, type Screen, type StateField, type Target } from '../spec/types';

export type FileMap = Record<string, string>;

/** "me-send" → ["me", "send"]; "myStatus" → ["my", "status"] */
export function words(s: string): string[] {
  return s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^a-zA-Z0-9]+/).filter(Boolean).map((w) => w.toLowerCase());
}
export const camel = (s: string) => words(s).map((w, i) => (i ? w[0]!.toUpperCase() + w.slice(1) : w)).join('');
export const pascal = (s: string) => words(s).map((w) => w[0]!.toUpperCase() + w.slice(1)).join('');
export const snake = (s: string) => words(s).join('_');
export const upperSnake = (s: string) => snake(s).toUpperCase();

/** Last packageId segment, used to prefix generated resources so they can't collide with the host template's */
export const shortName = (p: Project) => p.meta.packageId.split('.').pop()!.replace(/[^a-z0-9]/g, '');

const JAVA_RESERVED = new Set(('abstract assert boolean break byte case catch char class const continue default do double else enum extends final '
  + 'finally float for goto if implements import instanceof int interface long native new package private protected public return short static '
  + 'strictfp super switch synchronized this throw throws transient try void volatile while true false null var record yield').split(' '));
const CS_RESERVED = new Set(('abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else '
  + 'enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null '
  + 'object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct '
  + 'switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while').split(' '));
const JS_RESERVED = new Set(('break case catch class const continue debugger default delete do else enum export extends false finally for function '
  + 'if import in instanceof new null return super switch this throw true try typeof var void while with yield let static await').split(' '));

export const javaIdent = (s: string) => (JAVA_RESERVED.has(s) ? `${s}_` : s);
export const csIdent = (s: string) => (CS_RESERVED.has(s) ? `@${s}` : s);
export const jsIdent = (s: string) => (JS_RESERVED.has(s) ? `${s}_` : s);

export function xmlEsc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
/** Android string resources additionally need \' \" and a leading @ or ? escaped */
export function androidStr(s: string): string {
  return xmlEsc(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/&quot;/g, '\\"').replace(/^([@?])/, '\\$1').replace(/\n/g, '\\n');
}
/**
 * A Java/C#/JS double-quoted string literal. JSON.stringify escapes quotes, backslashes and
 * C0 controls; the rest are line terminators that C# (U+0085, U+2028, U+2029) refuses inside
 * a literal, so they're escaped too.
 */
export const strLit = (s: string) => JSON.stringify(s).replace(/[\u0085\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/**
 * Comment-safe one-liner: no comment terminators (nor "--", which XML comments forbid), no line terminators of any target language
 * (\r and U+0085/U+2028/U+2029 end a // comment in C# or JS), and no \\u escapes, which javac
 * decodes even inside comments (\\u000a would end the comment).
 */
export const commentSafe = (s: string) => s
  .replace(/\*\//g, '* /').replace(/-(?=-)/g, '- ')
  .replace(/\s*[\n\r\u0085\u2028\u2029]\s*/g, ' ')
  .replace(/\\(?=u)/g, '\\ ');

// Formats every identifier-like value must have before it is spliced into generated source.
// The schema enforces most of them on load; emitters check again because they also run on the
// live store and are the last step before code exists.
const IDENT = /^[a-zA-Z][a-zA-Z0-9_]*$/;
const ID = /^[a-zA-Z][a-zA-Z0-9_-]*$/;
const BIND = /^(\$item\.)?[a-zA-Z][a-zA-Z0-9_]*$/;
const TYPE = /^[a-z][a-z0-9-]*$/;
const PACKAGE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;
const VERSION = /^\d+\.\d+\.\d+$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
/** Same rule as the schema's pngDataUrl: uploaded pictures are base64 PNG data: URLs and nothing else */
const PNG_DATA_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;

/** Throws if any identifier-like value in the project could change the meaning of generated code */
export function assertEmittable(p: Project): void {
  const bad: string[] = [];
  const check = (re: RegExp, v: unknown, what: string) => { if (typeof v !== 'string' || !re.test(v)) bad.push(`${what} ${JSON.stringify(v)}`); };
  check(PACKAGE, p.meta.packageId, 'package id');
  check(VERSION, p.meta.version, 'version');
  check(ID, p.entry.openScreen, 'entry screen');
  const fields = (fs: StateField[] | undefined) => {
    for (const f of fs ?? []) {
      check(IDENT, f.key, 'data field');
      for (const o of f.options ?? []) if (o.color !== undefined) check(HEX, o.color, 'option color');
      fields(f.itemFields);
    }
  };
  fields(p.state);
  for (const a of p.actions) {
    check(ID, a.id, 'action id');
    for (const k of Object.keys(a.params ?? {})) check(ID, k, 'action parameter');
  }
  if (p.theme?.style !== undefined && !(STYLES as readonly string[]).includes(p.theme.style)) bad.push(`style ${JSON.stringify(p.theme.style)}`);
  for (const c of [p.theme?.accent, p.theme?.primary, p.theme?.header, p.banner?.background]) if (c !== undefined) check(HEX, c, 'color');
  if (p.entry.iconImage !== undefined) check(PNG_DATA_URL, p.entry.iconImage, 'launch icon picture');
  for (const l of [p.banner?.left, p.banner?.right]) if (l !== undefined && l !== 'icon') check(PNG_DATA_URL, l, 'banner logo picture');
  for (const a of [p.banner?.align, p.banner?.showOn]) if (a !== undefined) check(/^(left|center|home|all)$/, a, 'banner setting');
  for (const s of p.screens) {
    check(ID, s.id, 'screen id');
    for (const n of walk(s.root)) {
      check(ID, n.id, 'component id');
      check(TYPE, n.type, 'component type');
      if (n.bind !== undefined) check(BIND, n.bind, 'connection');
      if (n.visibleWhen) check(BIND, n.visibleWhen.key, 'visibility field');
      for (const k of Object.keys(n.props)) check(ID, k, 'property');
      for (const [ev, a] of Object.entries(n.on ?? {})) { check(IDENT, ev, 'event'); check(ID, a, 'action id'); }
    }
  }
  if (bad.length) throw new Error(`Can't generate code: invalid ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? ` and ${bad.length - 3} more` : ''}.`);
}

/** A table's columns (item field names). Anything that isn't a plain identifier is dropped:
 *  emitters use these as property names in code. */
export const tableColumns = (props: Record<string, unknown>): string[] =>
  (Array.isArray(props.columns) ? props.columns : []).filter((c): c is string => typeof c === 'string' && IDENT.test(c));

export const HEADER_NOTE = 'Generated by TAK Plugin UI Builder from ui-spec.json. Scaffold: edit freely, but regenerating overwrites.';

/** Fields of a list's items, or [] */
export const itemFieldsOf = (f: StateField | undefined) => (f?.type === 'list' ? f.itemFields ?? [] : []);

// ---------------------------------------------------------------- look: launch icon, colors, banner
//
// The designer's branding (Project.entry.iconImage, Project.theme, Project.banner) applied in
// generated code, not only in mockups. Every emitter reads it through these helpers so the
// platforms agree with each other and with the preview (src/skins/banner.ts).

/** An uploaded picture an emitter ships as a file: the launch icon or a banner logo with its own image */
export type ImageRef = 'icon' | 'banner-left' | 'banner-right';
/** Where each picture lands in one target's scaffold (only pictures the project has) */
export type ImagePaths = Partial<Record<ImageRef, string>>;

/** The data: URL behind an image reference, or undefined when that picture isn't uploaded */
export function imageData(p: Project, ref: ImageRef): string | undefined {
  if (ref === 'icon') return p.entry.iconImage;
  const l = p.banner?.[ref === 'banner-left' ? 'left' : 'right'];
  return l && l !== 'icon' ? l : undefined;
}

/** Keep only the pictures the project actually has */
export function presentImages(p: Project, paths: ImagePaths): ImagePaths {
  const out: ImagePaths = {};
  for (const [ref, path] of Object.entries(paths) as [ImageRef, string][]) if (path && imageData(p, ref)) out[ref] = path;
  return out;
}

/** Bytes of a base64 data: URL (validated by assertEmittable / the schema before it gets here) */
export function dataUrlBytes(url: string): Uint8Array {
  const bin = atob(url.slice(url.indexOf(',') + 1));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** The designer's colors with readable text for each fill. Unset roles stay undefined (= the platform's own). */
export interface Look {
  accent?: string;
  primary?: string;
  primaryText?: string;
  header?: string;
  headerText?: string;
}
export function lookOf(p: Project): Look {
  const t = p.theme ?? {};
  const ok = (c: string | undefined) => (c && HEX.test(c) ? c : undefined);
  const [accent, primary, header] = [ok(t.accent), ok(t.primary), ok(t.header)];
  return {
    ...(accent ? { accent } : {}),
    ...(primary ? { primary, primaryText: textOn(primary) } : {}),
    ...(header ? { header, headerText: textOn(header) } : {}),
  };
}

/** The banner as emitters build it. Logos name the picture to show; a logo whose picture isn't uploaded is left out. */
export interface BannerPlan {
  title: string;
  subtitle: string;
  align: 'left' | 'center';
  /** background and text; undefined = the platform's header/section colors */
  bg?: string;
  fg?: string;
  left?: ImageRef;
  right?: ImageRef;
}
export function bannerPlan(p: Project): BannerPlan | null {
  const b = p.banner;
  if (!b) return null;
  const bg = [b.background, p.theme?.header].find((c) => c && HEX.test(c));
  const logo = (side: 'left' | 'right'): ImageRef | undefined => {
    const l = b[side];
    const ref: ImageRef | undefined = l === undefined ? undefined : l === 'icon' ? 'icon' : `banner-${side}`;
    return ref && imageData(p, ref) ? ref : undefined;
  };
  const [left, right] = [logo('left'), logo('right')];
  return {
    title: bannerTitle(p),
    subtitle: b.subtitle?.trim() ?? '',
    align: b.align === 'center' ? 'center' : 'left',
    ...(bg ? { bg, fg: textOn(bg) } : {}),
    ...(left ? { left } : {}),
    ...(right ? { right } : {}),
  };
}

/** Whether the banner sits on top of this screen (same rule as the preview). A banner whose title the
 *  title bar already shows, with no logo and no second line, has nothing left to draw. */
export function bannerOn(p: Project, s: Screen, t: Target): boolean {
  if (!bannerPlaced(p, s)) return false;
  const b = bannerPlan(p)!;
  return bannerShowsTitle(p, s, t) || !!(b.subtitle || b.left || b.right);
}

/** Anything to brand at all */
export const hasLook = (p: Project) => !!(p.entry.iconImage || p.banner || Object.keys(lookOf(p)).length);
