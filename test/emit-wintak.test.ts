// Builds every template's WinTAK scaffold as one WPF library (dotnet, LangVersion 7.3 to match
// WinTAK's .NET Framework toolchain), and checks every {Binding} path names a generated
// property: WPF only reports broken binding paths at runtime, so the build alone can't.

import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { emitWintak } from '../src/emit/wintak';
import { loadProject } from '../src/spec/load';
import type { Project } from '../src/spec/types';
import { SAMPLES } from './samples';
import { brandRaw, repeatRaw, styledRaws } from './branded';

const ROOT = join('.emit-tmp', 'wintak');
let dotnet = false;
try { execFileSync('dotnet', ['--version'], { stdio: 'pipe' }); dotnet = true; } catch { /* no .NET SDK: skip the build */ }
const isWindows = process.platform === 'win32';

const load = (raw: unknown): Project => {
  const r = loadProject(raw);
  if (!r.ok) throw new Error('bad template');
  return r.project;
};
/** every template, plain and with icon, colors and banner (PluginTheme.xaml, PluginBanner.xaml) */
const plain = SAMPLES.map((t) => load(t.raw));
const branded = SAMPLES.map((t) => load(brandRaw(t.raw)));
const repeat = SAMPLES.map((t) => load(repeatRaw(t.raw)));
const styled = SAMPLES.flatMap((t) => styledRaws(t.raw).map(([, raw]) => load(raw)));
const projects = [...plain, ...branded, ...repeat, ...styled];

describe('WinTAK scaffold', () => {
  it('every {Binding} path exists on the view model or an item class', () => {
    for (const p of projects) {
      const files = emitWintak(p);
      const cs = files['ViewModels/PluginViewModel.cs']!;
      const props = new Set([...cs.matchAll(/public [\w<>?.]+ (\w+) \{/g)].map((m) => m[1]!));
      for (const [path, body] of Object.entries(files)) {
        if (!path.endsWith('.xaml')) continue;
        // (a control template's bindings to its own control aren't view model paths)
        for (const m of body.matchAll(/\{Binding (?!\w+, Mode=TwoWay, RelativeSource=\{RelativeSource TemplatedParent\})(?:DataContext\.)?([A-Za-z_][\w]*)/g)) {
          expect(props.has(m[1]!), `${p.meta.name} ${path}: {Binding ${m[1]}} has no matching property`).toBe(true);
        }
      }
    }
  });

  // one build per variant: plain and branded share a namespace, so one library can't hold them
  it.skipIf(!dotnet || !isWindows).each([['plain', plain], ['branded', branded], ['repeated title', repeat], ['styles', styled]] as const)(`%s: builds as WPF with LangVersion 7.3${dotnet && isWindows ? '' : ' (SKIPPED: needs Windows + .NET SDK)'}`, (name, variant) => {
    const root = join(ROOT, name);
    rmSync(root, { recursive: true, force: true });
    variant.forEach((p, i) => {
      for (const [path, body] of Object.entries(emitWintak(p))) {
        if (path.endsWith('.md')) continue;
        const full = join(root, `t${i}`, path);
        mkdirSync(dirname(full), { recursive: true });
        writeFileSync(full, body);
      }
    });
    writeFileSync(join(root, 'Scaffolds.csproj'), [
      '<Project Sdk="Microsoft.NET.Sdk">', '  <PropertyGroup>',
      '    <TargetFramework>net8.0-windows</TargetFramework>', '    <UseWPF>true</UseWPF>', '    <OutputType>Library</OutputType>',
      '    <LangVersion>7.3</LangVersion>', '    <Nullable>disable</Nullable>', '    <TreatWarningsAsErrors>false</TreatWarningsAsErrors>',
      '    <ImplicitUsings>disable</ImplicitUsings>', '  </PropertyGroup>', '</Project>', ''].join('\n'));
    let output = '';
    let ok = true;
    try {
      output = execFileSync('dotnet', ['build', join(root, 'Scaffolds.csproj'), '-nologo', '-v', 'q', '-clp:ErrorsOnly'], { stdio: 'pipe' }).toString();
    } catch (e) {
      ok = false;
      const err = e as { stdout?: Buffer; stderr?: Buffer };
      output = (err.stdout?.toString() ?? '') + (err.stderr?.toString() ?? '');
    }
    expect(ok, output.split('\n').filter((l) => /error/i.test(l)).slice(0, 15).join('\n')).toBe(true);
  }, 240_000);
});
