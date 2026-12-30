// A project file is untrusted input: anyone can hand a user a .takui.json. Every free-text
// value in it (names, labels, intents, prop text, enum values, defaults, action params) is
// interpolated into generated Java, Kotlin, C#, XAML, Android XML, JS, TS and Vue. This test
// plants a payload that tries to break out of every kind of literal and comment, then lexes
// each generated file and fails if the marker ever lands in code instead of inside a string
// literal, a comment, XML text or an attribute value.

import { parse as parseSfc, compileTemplate } from '@vue/compiler-sfc';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { emitScaffold } from '../src/emit';
import { assertEmittable } from '../src/emit/common';
import { loadProject } from '../src/spec/load';
import { TARGETS, type Project } from '../src/spec/types';
import { SAMPLES } from './samples';
import { brandRaw, styledRaw } from './branded';

const MARK = 'PWNED';
/** Breakouts for every target language, plus line terminators that end // comments in some of them */
const PAYLOAD = [
  `"); ${MARK}(); //`, `'); ${MARK}(); //`, `*/ ${MARK}(); /*`, `\n${MARK}();\n`, `\r${MARK}();`, `\u2028${MARK}();`,
  `\u2029${MARK}();`, `\u0085${MARK}();`, `\\u000a${MARK}();`, `\\u000d${MARK}();`, `\\" + ${MARK}() + \\"`,
  '${' + MARK + '()}', `$${MARK}`, `{${MARK}()}`, `{{ ${MARK}() }}`, '`+' + MARK + '()+`', `</string><${MARK}/>`,
  `"/><${MARK} x="`, `--><${MARK}/><!--`, `]]><${MARK}/>`, `</script><${MARK}>`, `@string/${MARK}`, `{x:Static ${MARK}}`,
].join(' ');

/** Values that only mean something at the very start: XAML markup extensions, Android resource references */
const LEADING = [`{x:Static ${MARK}}`, `{Binding ${MARK}}`, `@string/${MARK}`, `?attr/${MARK}`, `@+id/${MARK}`];

/** Keys whose values are references or formats, not free text: the schema/validator owns them */
const NOT_TEXT = new Set(['spec', 'packageId', 'version', 'id', 'key', 'type', 'kind', 'surface', 'openScreen', 'bind', 'op',
  'targets', 'iconImage', 'left', 'right', 'align', 'background', 'showOn', 'accent', 'primary', 'header', 'color', 'screen']);

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

/** Paths (key lists) of every free-text string in the project */
function textPaths(v: Json, path: (string | number)[] = [], out: (string | number)[][] = []): (string | number)[][] {
  if (typeof v === 'string') {
    const key = path[path.length - 1];
    const parent = path[path.length - 2];
    if (typeof key === 'string' && NOT_TEXT.has(key) && parent !== 'props' && parent !== 'params') return out;
    if (parent === 'on') return out; // event → action id
    if (path.includes('spellingAllow')) return out;
    out.push(path);
  } else if (Array.isArray(v)) v.forEach((x, i) => textPaths(x, [...path, i], out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) textPaths(x, [...path, k], out);
  return out;
}

function setAt(root: Json, path: (string | number)[], value: string) {
  let node = root as Record<string | number, Json>;
  for (const k of path.slice(0, -1)) node = node[k] as Record<string | number, Json>;
  node[path[path.length - 1]!] = value;
}

const errorCount = (raw: Json) => {
  const r = loadProject(JSON.parse(JSON.stringify(raw)));
  return r.ok ? r.issues.filter((i) => i.severity === 'error').length : Infinity;
};

/** Plant the payload in every free-text value that still validates afterwards */
function hostile(raw: unknown, plant: (before: string) => string = (b) => `${b} ${PAYLOAD}`): Project {
  const obj = JSON.parse(JSON.stringify(raw)) as Json;
  (obj as { meta: { targets: string[] } }).meta.targets = [...TARGETS];
  const base = errorCount(obj);
  for (const path of textPaths(obj)) {
    let node = obj as Record<string | number, Json>;
    for (const k of path.slice(0, -1)) node = node[k] as Record<string | number, Json>;
    const before = node[path[path.length - 1]!] as string;
    setAt(obj, path, plant(before));
    if (errorCount(obj) > base) setAt(obj, path, before);
  }
  const r = loadProject(obj);
  if (!r.ok) throw new Error('hostile project failed to load');
  return r.project;
}

// ---- C-family lexer: what's left after removing comments and literal contents is code ----

/** javac translates \uXXXX everywhere (comments included) before lexing */
function javaUnicode(src: string): string {
  return src.replace(/(\\+)u+([0-9a-fA-F]{4})/g, (m, slashes: string, hex: string) =>
    slashes.length % 2 ? slashes.slice(1) + String.fromCharCode(parseInt(hex, 16)) : m);
}

type Lang = 'java' | 'cs' | 'kt';

/** A template hole ({expr} or a bare identifier) starting at i: hand its text to `take` as code, return the index after it */
function hole(src: string, i: number, take: (code: string) => void): number {
  if (src[i] !== '{') {
    const m = /^[a-zA-Z_][a-zA-Z0-9_]*/.exec(src.slice(i))!;
    take(m[0]);
    return i + m[0].length;
  }
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}' && --depth === 0) { take(src.slice(i + 1, j)); return j + 1; }
  }
  throw new Error('unterminated template hole');
}
/** Line terminators that end a // comment and are illegal inside a plain string literal */
const EOL: Record<Lang, RegExp> = { java: /[\n\r]/, kt: /[\n\r]/, cs: /[\n\r\u2028\u2029\u0085]/ };

function codeOf(src: string, lang: Lang): string {
  if (lang === 'java') src = javaUnicode(src);
  let code = '';
  let i = 0;
  const eol = EOL[lang];
  while (i < src.length) {
    const c = src[i]!;
    const two = src.slice(i, i + 2);
    if (two === '//') {
      while (i < src.length && !eol.test(src[i]!)) i++;
    } else if (two === '/*') {
      const end = src.indexOf('*/', i + 2);
      if (end < 0) throw new Error('unterminated block comment');
      i = end + 2;
      code += ' ';
    } else if (lang === 'kt' && src.startsWith('"""', i)) {
      i += 3;
      while (!src.startsWith('"""', i)) {
        if (i >= src.length) throw new Error('unterminated raw string');
        if (src[i] === '$' && /[{a-zA-Z_]/.test(src[i + 1] ?? '')) i = hole(src, i + 1, (h) => { code += ` ${h} `; });
        else i++;
      }
      i += 3;
      code += '""';
    } else if (c === '"' || c === "'") {
      const verbatim = lang === 'cs' && src[i - 1] === '@';
      const interpolated = lang === 'cs' && (src[i - 1] === '$' || src.slice(i - 2, i) === '$@' || src.slice(i - 2, i) === '@$');
      i++;
      while (src[i] !== c || (verbatim && src[i + 1] === c && (i += 1))) {
        if (i >= src.length) throw new Error(`unterminated ${c} literal`);
        if (!verbatim && eol.test(src[i]!)) throw new Error(`line break inside a ${c} literal: ${JSON.stringify(src.slice(i - 120, i + 10))}`);
        if (!verbatim && src[i] === '\\') i += 2;
        else if (lang === 'kt' && c === '"' && src[i] === '$' && /[{a-zA-Z_]/.test(src[i + 1] ?? '')) i = hole(src, i + 1, (h) => { code += ` ${h} `; });
        else if (interpolated && src[i] === '{' && src[i + 1] !== '{') i = hole(src, i, (h) => { code += ` ${h} `; });
        else if (interpolated && src[i] === '{') i += 2;
        else i++;
      }
      i++;
      code += '""';
    } else {
      code += c;
      i++;
    }
  }
  return code;
}

// ---- JS / TS / Vue: walk the TypeScript AST; identifiers are code, literals and comments aren't ----

function tsIdentifiers(src: string, file: string): string[] {
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  const diags = (sf as unknown as { parseDiagnostics: ts.Diagnostic[] }).parseDiagnostics;
  if (diags.length) throw new Error(`${file}: ${ts.flattenDiagnosticMessageText(diags[0]!.messageText, '\n')}`);
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) out.push(n.text);
    if (ts.isTemplateExpression(n) || ts.isNoSubstitutionTemplateLiteral(n)) { /* spans are visited as children */ }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

function vueCode(src: string, file: string): string[] {
  const { descriptor, errors } = parseSfc(src, { filename: file });
  if (errors.length) throw new Error(`${file}: ${String(errors[0])}`);
  const ids: string[] = [];
  for (const block of [descriptor.script, descriptor.scriptSetup]) if (block) ids.push(...tsIdentifiers(block.content, `${file}.ts`));
  if (descriptor.template) {
    const out = compileTemplate({ source: descriptor.template.content, filename: file, id: 'x' });
    if (out.errors.length) throw new Error(`${file}: ${String(out.errors[0])}`);
    ids.push(...tsIdentifiers(out.code, `${file}.render.js`));
  }
  for (const s of descriptor.styles) if (s.content.includes(MARK)) ids.push(`style:${MARK}`);
  return ids;
}

// ---- XML / XAML: the marker may sit in text or an attribute value, never in a name ----

function xmlProblems(src: string, file: string, xaml: boolean): string[] {
  const doc = new JSDOM(src, { contentType: 'text/xml' }).window.document;
  if (doc.getElementsByTagName('parsererror').length) return [`${file}: not well-formed XML`];
  const problems: string[] = [];
  const visit = (el: Element) => {
    if (el.nodeName.includes(MARK)) problems.push(`${file}: element <${el.nodeName}>`);
    for (const a of Array.from(el.attributes)) {
      if (a.name.includes(MARK)) problems.push(`${file}: attribute ${a.name}`);
      // XAML reads {…} at the start of an attribute as a markup extension; Android reads @… / ?… as a reference
      if (a.value.includes(MARK) && (xaml ? /^\s*\{(?!\})/.test(a.value) : /^[@?]/.test(a.value))) problems.push(`${file}: ${a.name}="${a.value.slice(0, 40)}"`);
    }
    for (const c of Array.from(el.children)) visit(c);
  };
  visit(doc.documentElement);
  // Android string resources: a value starting with @ or ? is a reference, not text
  for (const s of Array.from(doc.getElementsByTagName('string'))) {
    if (/^[@?]/.test(s.textContent ?? '') && s.textContent!.includes(MARK)) problems.push(`${file}: <string> ${s.getAttribute('name')}`);
  }
  return problems;
}

/** The marker as a token of its own. Emitters legitimately turn text into identifiers
 *  ("Busy PWNED" → MY_STATUS_BUSY_PWNED), which is sanitizing, not a breakout. */
const STANDALONE = new RegExp(`(^|[^A-Za-z0-9_$])${MARK}(?![A-Za-z0-9_])`);
const near = (code: string) => { const i = code.search(STANDALONE); return JSON.stringify(code.slice(Math.max(0, i - 80), i + 20)); };

function problemsIn(path: string, body: string): string[] {
  if (!body.includes(MARK) && !/\\u000[ad]/i.test(body)) return [];
  try {
    for (const [ext, lang] of [['.java', 'java'], ['.kt', 'kt'], ['.cs', 'cs']] as const) {
      if (!path.endsWith(ext)) continue;
      const code = codeOf(body, lang);
      return STANDALONE.test(code) ? [`${path}: payload reached ${lang} code near ${near(code)}`] : [];
    }
    if (path.endsWith('.xaml')) return xmlProblems(body, path, true);
    if (path.endsWith('.xml')) return xmlProblems(body, path, false);
    if (path.endsWith('.vue')) return vueCode(body, path).some((x) => x === MARK || x === `style:${MARK}`) ? [`${path}: payload reached Vue code`] : [];
    if (/\.(m?js|ts)$/.test(path)) return tsIdentifiers(body, path).some((x) => x === MARK) ? [`${path}: payload reached JS/TS code`] : [];
    // stylesheets only ever hold validated colors and fixed rules: no project text at all
    if (path.endsWith('.css')) return body.includes(MARK) ? [`${path}: project text reached CSS`] : [];
  } catch (e) {
    return [`${path}: ${(e as Error).message}`];
  }
  return []; // .md: prose for the coding agent, see the handoff's untrusted-data framing
}

describe('generated code never executes project-file text', () => {
  // the branded variant adds an icon, colors and a banner, whose title and subtitle are free text too
  for (const t of SAMPLES.flatMap((x) => [x, { ...x, name: `${x.name} (icon, colors, banner)`, raw: brandRaw(x.raw) },
    { ...x, name: `${x.name} (rounded)`, raw: styledRaw(x.raw, 'rounded', true) }, { ...x, name: `${x.name} (phone style)`, raw: styledRaw(x.raw, 'phone', true) }])) {
    it(`${t.name}: payload in every text field stays inside literals and comments`, () => {
      const problems: string[] = [];
      for (const plant of [undefined, ...LEADING.map((l) => () => l)]) {
        for (const [target, files] of Object.entries(emitScaffold(hostile(t.raw, plant)))) {
          for (const [path, body] of Object.entries(files ?? {})) problems.push(...problemsIn(path, body).map((m) => `${target}/${m}`));
        }
      }
      expect([...new Set(problems)]).toEqual([]);
    });
  }

  const breakouts: [string, string][] = [
    ['A.java', `class A { String s = "x"); ${MARK}(); //"; }`],
    ['A.java', `class A { // note \\u000a${MARK}();\n}`],
    ['A.cs', `class A { // note \u2028${MARK}();\n}`],
    ['A.cs', `class A { string s = $"{${MARK}()}"; }`],
    ['A.kt', `val s = "\${${MARK}()}"`],
    ['A.kt', `val s = "$${MARK}"`],
    ['a.js', `const s = \`\${${MARK}()}\`;`],
    ['A.vue', `<template><div>{{ ${MARK}() }}</div></template>`],
    ['A.vue', `<script setup lang="ts">\n// </script><script>${MARK}()\n</script>`],
    ['a.xaml', `<Grid xmlns="x"><TextBlock Text="{x:Static ${MARK}}"/></Grid>`],
    ['a.xml', `<resources><string name="a">@string/${MARK}</string></resources>`],
    ['a.xml', `<resources><!-- a --><${MARK}/><!-- b --></resources>`],
  ];
  for (const [file, src] of breakouts) {
    it(`self-check: notices a breakout in ${file}: ${JSON.stringify(src).slice(0, 60)}`, () => expect(problemsIn(file, src)).not.toEqual([]));
  }
  it('self-check: escaped text is not a breakout', () => {
    expect(problemsIn('A.java', `class A { String s = "x\\"); ${MARK}(); //"; }`)).toEqual([]);
    expect(problemsIn('A.kt', `val s = "\\\${${MARK}()}"`)).toEqual([]);
    expect(problemsIn('A.vue', `<template><div>&#123;&#123; ${MARK}() &#125;&#125;</div></template>`)).toEqual([]);
  });
});

describe('emitters refuse identifiers that could become code', () => {
  const base = () => {
    const r = loadProject(SAMPLES[0]!.raw);
    if (!r.ok) throw new Error('bad template');
    return JSON.parse(JSON.stringify(r.project)) as Project;
  };
  const bad = ['x"); evil(); //', 'a b', 'a\nb', '../x', 'x;y', '1abc', ''];
  it('rejects bad ids, keys, binds and the package id before generating anything', () => {
    for (const v of bad) {
      const p1 = base(); p1.screens[0]!.id = v;
      expect(() => assertEmittable(p1), `screen id ${JSON.stringify(v)}`).toThrow();
      const p2 = base(); p2.meta.packageId = `org.example.${v}`;
      expect(() => assertEmittable(p2), `packageId ${JSON.stringify(v)}`).toThrow();
      const p3 = base(); if (p3.state[0]) { p3.state[0].key = v; expect(() => assertEmittable(p3), `key ${JSON.stringify(v)}`).toThrow(); }
      const p4 = base(); p4.screens[0]!.root.children[0]!.bind = v;
      if (v) expect(() => assertEmittable(p4), `bind ${JSON.stringify(v)}`).toThrow();
      const p5 = base(); p5.screens[0]!.root.children[0]!.type = v;
      expect(() => assertEmittable(p5), `type ${JSON.stringify(v)}`).toThrow();
    }
    expect(() => assertEmittable(base())).not.toThrow();
    const p6 = base(); p6.meta.version = '1.0.0"; evil(); "';
    expect(() => emitScaffold(p6)).toThrow();
  });
});

