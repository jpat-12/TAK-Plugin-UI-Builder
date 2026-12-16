import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ago, createLibrary, type KV } from '../src/app/library';
import { pickFromZip } from '../src/app/openFile';
import { extractPrompt } from '../src/app/setup';
import { newProject } from '../src/spec/factory';

const memory = (): KV & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};

describe('on-device project list', () => {
  it('adds, saves, renames and removes projects, newest first', () => {
    const kv = memory();
    const lib = createLibrary(kv, 'k');
    const a = newProject();
    const idA = lib.add(a, 1000);
    expect(lib.currentId.value).toBe(idA);
    const b = newProject(); b.meta.name = b.screens[0]!.title = 'Second';
    const idB = lib.add(b, 2000);
    expect(lib.entries.value.map((e) => e.name)).toEqual(['Second', 'My Plugin']);

    a.meta.targets = ['atak', 'weartak'];
    lib.save(a, idA, 3000);
    expect(lib.entries.value[0]).toMatchObject({ id: idA, targets: ['atak', 'weartak'], updatedAt: 3000 });

    lib.rename(idB, 'Renamed');
    const r = lib.read(idB)!;
    expect(r.meta.name).toBe('Renamed');
    expect(r.screens[0]!.title).toBe('Renamed'); // titles that echoed the old name follow
    expect(lib.entries.value.find((e) => e.id === idB)!.updatedAt).toBe(2000); // a rename isn't an edit

    // survives a reload
    const again = createLibrary(kv, 'k');
    expect(again.entries.value.map((e) => e.id)).toEqual([idA, idB]);
    expect(again.currentId.value).toBe(idB);

    again.remove(idB);
    expect(again.currentId.value).toBeNull();
    expect(kv.m.has(`k:lib:${idB}`)).toBe(false);
    expect(again.entries.value.map((e) => e.id)).toEqual([idA]);
  });

  it('shrugs off damaged storage', () => {
    const kv = memory();
    kv.setItem('k:lib', '{not json');
    const lib = createLibrary(kv, 'k');
    expect(lib.entries.value).toEqual([]);
    kv.setItem('k:lib:x', '{"spec":"nope"}');
    expect(lib.read('x')).toBeUndefined();
  });

  it('says when, in words', () => {
    expect(ago(0, 30_000)).toBe('just now');
    expect(ago(0, 5 * 60_000)).toBe('5 min ago');
    expect(ago(0, 30 * 3600_000)).toBe('yesterday');
  });
});

describe('importing an existing plugin', () => {
  it('pulls Prompt 1 out of the round-trip guide', () => {
    const md = readFileSync('docs/ROUND-TRIP.md', 'utf8');
    const p1 = extractPrompt(md, 1)!;
    expect(p1).toMatch(/^You are working in an existing TAK plugin repository/);
    expect(p1).toContain('takui/baseline.takui.json');
    expect(p1).not.toContain('````');
    expect(extractPrompt(md, 2)).toMatch(/^I edited this plugin's UI/);
    expect(extractPrompt(md, 9)).toBeUndefined();
  });

  it('finds the project inside a zip', () => {
    expect(pickFromZip(['takui/', 'takui/baseline.takui.json', 'takui/shift.takui.json', 'takui/takui-map.json'])).toBe('takui/shift.takui.json');
    expect(pickFromZip(['x-handoff/HANDOFF.md', 'x-handoff/ui-spec.json'])).toBe('x-handoff/ui-spec.json');
    expect(pickFromZip(['__MACOSX/takui/._a.takui.json', 'README.md'])).toBeUndefined();
  });
});
