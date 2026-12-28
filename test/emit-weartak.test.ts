// WearTAK scaffold tests. The generated Kotlin is compiled with kotlinc against the WearTAK plugin
// SDK's own SOURCE (not stubs): the SDK files the hosted UI touches, with the parcelize plugin.
// Then, when a real Android framework jar is available, every template runs: each page's schema
// must pass the SDK's MainUiSchemaContractValidator (and the settings schema its validator), and
// every enabled ACTION card is tapped the way the host does it (actionId + args from the card).
//
// Needs (skips with the reason in the test name otherwise):
//   - kotlinc 2.x (on PATH, or KOTLIN_HOME) and a JDK
//   - the SDK source: WEARTAK_SDK_SRC, or ../weartak-plugin-sdk next to this repo
//     (github.com/aegorsuch/weartak-plugin-sdk, checked at bd4ec1124f16dee5286ae47194d4160276f6b4e0)
//   - an Android jar: ANDROID_ALL_JAR (Robolectric's android-all, a real framework: compile + run),
//     else an Android SDK platform's android.jar (stubs: compile only)
// Writes to .emit-tmp/weartak (gitignored).

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { camel, pascal } from '../src/emit/common';
import { emitWeartak, kt } from '../src/emit/weartak';
import { loadProject } from '../src/spec/load';
import type { Project } from '../src/spec/types';
import { countCards, weartakPages, WEARTAK_MAX_CARDS } from '../src/spec/weartak';
import { validateProject } from '../src/spec/validate';
import { TEMPLATES } from '../src/templates';
import { brandRaw, repeatRaw } from './branded';

const ROOT = join('.emit-tmp', 'weartak');
const win = process.platform === 'win32';

function run(cmd: string, args: string[]): string {
  return execFileSync(cmd, args, { stdio: 'pipe', shell: win && cmd.endsWith('.bat'), maxBuffer: 64 << 20 }).toString();
}
function findKotlinc(): { exe: string; lib: string } | undefined {
  const home = process.env.KOTLIN_HOME;
  const candidates = home ? [join(home, 'bin', win ? 'kotlinc.bat' : 'kotlinc')] : [];
  for (const dir of (process.env.PATH ?? '').split(delimiter)) candidates.push(join(dir, win ? 'kotlinc.bat' : 'kotlinc'));
  for (const exe of candidates) {
    if (!existsSync(exe)) continue;
    const lib = join(dirname(dirname(realpathSync(exe))), 'lib');
    if (existsSync(join(lib, 'parcelize-compiler.jar'))) return { exe, lib };
  }
  return undefined;
}
function findAndroidJar(): { jar: string; real: boolean } | undefined {
  if (process.env.ANDROID_ALL_JAR && existsSync(process.env.ANDROID_ALL_JAR)) return { jar: process.env.ANDROID_ALL_JAR, real: true };
  const roots = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Android', 'Sdk')].filter(Boolean) as string[];
  for (const root of roots) {
    const pl = join(root, 'platforms');
    if (!existsSync(pl)) continue;
    const jar = readdirSync(pl).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1])).map((v) => join(pl, v, 'android.jar')).find(existsSync);
    if (jar) return { jar, real: false };
  }
  return undefined;
}
const SDK_SRC = [process.env.WEARTAK_SDK_SRC, resolve('..', 'weartak-plugin-sdk')].filter(Boolean)
  .map((d) => join(d!, 'src', 'main', 'java', 'com', 'weartak', 'plugin', 'sdk')).find((d) => existsSync(join(d, 'MainUiActionContract.kt')));
/** The SDK sources the hosted UI uses, plus what they import (no AIDL needed) */
const SDK_FILES = ['MainUiActionContract.kt', 'WearTakPluginContract.kt', 'HostSettingsContract.kt',
  'model/MainUiCardParcel.kt', 'model/PluginMainUiSchemaParcel.kt', 'model/SettingsFieldParcel.kt', 'model/SettingsFieldTypes.kt',
  'model/SettingsOptionParcel.kt', 'model/SettingsSchemaParcel.kt', 'model/SensorEventParcel.kt',
  'validation/SchemaContractValidators.kt', 'validation/BundleContractValidator.kt', 'validation/ContractValidationResult.kt',
  'validation/ConditionGrammar.kt', 'validation/PluginStringPolicy.kt'];

let jdk = false;
try { run('javac', ['-version']); jdk = true; } catch { /* no JDK */ }
const kotlinc = findKotlinc();
const android = findAndroidJar();
const missing = [!jdk && 'JDK', !kotlinc && 'kotlinc', !SDK_SRC && 'WearTAK SDK source (WEARTAK_SDK_SRC)', !android && 'Android jar'].filter(Boolean);
const canCompile = missing.length === 0;
const canRun = canCompile && android!.real;

/** every template, then each again with icon, colors and banner (byId indexes the plain ones) */
const projects: Project[] = [...TEMPLATES.map((t) => t.raw), ...TEMPLATES.map((t) => brandRaw(t.raw)), ...TEMPLATES.map((t) => repeatRaw(t.raw))].map((raw) => {
  const r = loadProject(raw);
  if (!r.ok) throw new Error('bad template');
  return r.project;
});
const byId = (id: string) => projects[TEMPLATES.findIndex((t) => t.id === id)]!;
const dirOf = (p: Project) => `app/src/main/java/${p.meta.packageId.replace(/\./g, '/')}/hosted`;

describe('WearTAK scaffold: structure', () => {
  it('emits state, actions, hosted UI and wiring notes in <packageId>.hosted', () => {
    const files = emitWeartak(byId('status-board'));
    expect(Object.keys(files).sort()).toEqual(['SCAFFOLD.md', ...['Actions.kt', 'HostedUi.kt', 'PluginState.kt'].map((f) => `${dirOf(byId('status-board'))}/${f}`)]);
    const ui = files[`${dirOf(byId('status-board'))}/HostedUi.kt`]!;
    expect(ui).toContain('package org.example.statusboard.hosted');
    expect(ui).toContain('fun mainUiSchema(): PluginMainUiSchemaParcel');
    expect(ui).toContain('fun invokeMainUiAction(actionId: String?, args: Bundle?): Boolean');
    expect(ui).toContain('MainUiSchemaContractValidator.validate(raw)');
    expect(ui).not.toContain('strictV1CardTypesOnly'); // strict v1 rejects ACTION cards
  });

  it('turns the design into host cards: headings, live subtitles, chips, choice steppers and list rows', () => {
    const ui = emitWeartak(byId('status-board'))[`${dirOf(byId('status-board'))}/HostedUi.kt`]!;
    expect(ui).toContain('status(cards, "me-section", "Me")');
    expect(ui).toContain('status(cards, "me-badge", "My status", PluginState.labelOf(PluginState.MY_STATUS_OPTIONS, state.myStatus))');
    expect(ui).toContain('chip(cards, "me-send", "Update status", "send-status", NO_ARGS)');
    expect(ui).toContain('"ui:cycle:me-status" -> { state.myStatus = PluginState.next(PluginState.MY_STATUS_OPTIONS, state.myStatus) }');
    expect(ui).toMatch(/for \(\(i, teamItem\) in state\.team\.withIndex\(\)\)/);
    expect(ui).toContain('"focus-member" -> actions.focusMember(row as? PluginState.TeamItem)');
    expect(ui).toContain('"+" + (state.team.size - i) + " more"');
  });

  it('carries each intent as KDoc; row actions take the tapped item', () => {
    const a = emitWeartak(byId('status-board'))[`${dirOf(byId('status-board'))}/Actions.kt`]!;
    expect(a).toContain('Broadcast my status and note to the team as a CoT event');
    expect(a).toContain('fun sendStatus()');
    expect(a).toContain('fun focusMember(item: PluginState.TeamItem?)');
  });

  it('settings screens become hosted settings fields; navigate actions switch the page and get a back arrow', () => {
    const p = byId('event-cad');
    const ui = emitWeartak(p)[`${dirOf(p)}/HostedUi.kt`]!;
    expect(ui).toContain('SettingsFieldParcel(fieldId = "isDispatcher", label = "Dispatcher mode", fieldType = SettingsFieldTypes.TOGGLE, defaultValueLiteral = "false")');
    expect(ui).toContain('looks like a credential'); // the what3words API key
    const nav = p.actions.find((a) => a.kind === 'navigate' && weartakPages(p).some((s) => s.id === a.params?.screen))!;
    expect(ui).toContain(`${kt(nav.id)} -> page = ${kt(nav.params!.screen!)}`);
    expect(ui).toContain('actionPlacement = MainUiActionContract.HEADER_END');
    expect(emitWeartak(p)[`${dirOf(p)}/Actions.kt`]).not.toContain(`fun ${camel(nav.id)}(`);
  });

  it('templates that target WearTAK fit the 16-card page as designed (lists counted one row)', () => {
    const watch = projects.filter((p) => p.meta.targets.includes('weartak'));
    expect(watch.map((p) => p.meta.packageId)).toContain('org.example.teamcheckin');
    for (const p of watch) for (const s of weartakPages(p)) expect(countCards(p, s), `${p.meta.name} / ${s.id}`).toBeLessThanOrEqual(WEARTAK_MAX_CARDS);
  });

  it('warns when a screen needs more cards than a watch page holds', () => {
    const p = structuredClone(byId('hello-status'));
    p.meta.targets = ['weartak'];
    const root = p.screens[0]!.root;
    for (let i = 0; i < 20; i++) root.children.push({ id: `extra-${i}`, kind: 'element', type: 'heading', props: { text: `Line ${i}` } });
    const issues = validateProject(p).filter((x) => x.message.includes('watch page'));
    expect(issues).toHaveLength(1);
    expect(issues[0]!.severity).toBe('warning');
    expect(issues[0]!.ref).toBe(p.screens[0]!.id);
  });
});

/** A Kotlin main that drives one template's HostedUi the way the host does */
function probe(p: Project, i: number): string {
  const pkg = `${p.meta.packageId}.hosted`;
  const lists = p.state.filter((f) => f.type === 'list');
  const fill = lists.map((f) => `    repeat(20) { ui.state.${camel(f.key)}.add(${pkg}.PluginState.${pascal(f.key)}Item()) }`);
  return [
    `object Probe${i} {`,
    '  fun run(): Int {',
    `    val actions = java.lang.reflect.Proxy.newProxyInstance(${pkg}.Actions::class.java.classLoader, arrayOf(${pkg}.Actions::class.java)) { _, _, _ -> null } as ${pkg}.Actions`,
    `    val ui = ${pkg}.HostedUi(${pkg}.PluginState(), actions)`,
    ...fill,
    '    var taps = 0',
    `    for (page in listOf(${weartakPages(p).map((s) => kt(s.id)).join(', ')})) {`,
    '      ui.page = page',
    '      val schema = ui.mainUiSchema()',
    `      check(MainUiSchemaContractValidator.validate(schema) is ContractValidationResult.Ok) { ${kt(p.meta.name)} + " page " + page + " fails the SDK validator" }`,
    `      check(schema.cards.size <= WearTakPluginContract.MAX_MAIN_UI_CARDS)`,
    '      for (card in schema.cards) {',
    '        if (card.cardType != MainUiCardTypes.ACTION) continue',
    '        val action = MainUiActionContract.parseContent(card.content).toResult().getOrThrow()',
    '        if (!action.enabled) continue',
    '        ui.page = page',
    `        check(ui.invokeMainUiAction(action.actionId, action.args)) { ${kt(p.meta.name)} + ": unknown action " + action.actionId }`,
    '        taps++',
    '      }',
    '    }',
    `    check(SettingsSchemaContractValidator.validate(ui.settingsSchema()) is ContractValidationResult.Ok) { ${kt(p.meta.name)} + " settings fail the SDK validator" }`,
    '    ui.applySettings(ui.settingsValues())',
    '    return taps',
    '  }',
    '}',
  ].join('\n');
}

describe('WearTAK scaffold: compiled and run against the SDK', () => {
  it.skipIf(!canCompile)(`every template compiles with kotlinc against the WearTAK SDK source${canCompile ? '' : ` (SKIPPED: no ${missing.join(', ')})`}`, () => {
    rmSync(ROOT, { recursive: true, force: true });
    const sources: string[] = SDK_FILES.map((f) => join(SDK_SRC!, f));
    projects.forEach((p, i) => {
      for (const [path, body] of Object.entries(emitWeartak(p))) {
        if (!path.endsWith('.kt')) continue;
        const f = join(ROOT, `t${i}`, path);
        mkdirSync(dirname(f), { recursive: true });
        writeFileSync(f, body);
        sources.push(f);
      }
    });
    const probeFile = join(ROOT, 'probe', 'Probe.kt');
    mkdirSync(dirname(probeFile), { recursive: true });
    writeFileSync(probeFile, [
      'import com.weartak.plugin.sdk.MainUiActionContract', 'import com.weartak.plugin.sdk.WearTakPluginContract',
      'import com.weartak.plugin.sdk.model.MainUiCardTypes', 'import com.weartak.plugin.sdk.validation.ContractValidationResult',
      'import com.weartak.plugin.sdk.validation.MainUiSchemaContractValidator', 'import com.weartak.plugin.sdk.validation.SettingsSchemaContractValidator', '',
      ...projects.map(probe), '',
      `fun main() { println("taps=" + (${projects.map((_, i) => `Probe${i}.run()`).join(' + ')})) }`, '',
    ].join('\n'));
    sources.push(probeFile);
    const cp = [android!.jar, join(kotlinc!.lib, 'parcelize-runtime.jar')].join(delimiter);
    let out = '';
    try {
      run(kotlinc!.exe, ['-nowarn', `-Xplugin=${join(kotlinc!.lib, 'parcelize-compiler.jar')}`, '-cp', cp, '-d', join(ROOT, 'classes'), ...sources]);
    } catch (e) {
      const err = e as { stderr?: Buffer; stdout?: Buffer };
      out = (err.stderr?.toString() ?? '') + (err.stdout?.toString() ?? '');
    }
    expect(out.split('\n').filter((l) => /error:/.test(l)).slice(0, 12).join('\n')).toBe('');
  }, 600_000);

  it.skipIf(!canRun)(`every page passes the SDK's validators and every chip dispatches${canRun ? '' : ' (SKIPPED: needs ANDROID_ALL_JAR and the compile step above)'}`, () => {
    // android.util.Log is native in the framework jar: a no-op stand-in goes first on the classpath
    const shim = join(ROOT, 'shim');
    mkdirSync(join(shim, 'android', 'util'), { recursive: true });
    writeFileSync(join(shim, 'android', 'util', 'Log.java'), ['package android.util;', 'public final class Log {',
      ...['v', 'd', 'i', 'w', 'e'].map((l) => `  public static int ${l}(String t, String m) { return 0; } public static int ${l}(String t, String m, Throwable e) { return 0; }`),
      '  public static int w(String t, Throwable e) { return 0; } public static boolean isLoggable(String t, int l) { return false; }', '}', ''].join('\n'));
    run('javac', ['-nowarn', '-d', shim, join(shim, 'android', 'util', 'Log.java')]);
    const cp = [shim, join(ROOT, 'classes'), android!.jar, join(kotlinc!.lib, 'kotlin-stdlib.jar')].join(delimiter);
    const out = run('java', ['-cp', cp, 'ProbeKt']);
    const taps = Number(/taps=(\d+)/.exec(out)?.[1]);
    expect(taps).toBeGreaterThan(50);
  }, 120_000);
});
