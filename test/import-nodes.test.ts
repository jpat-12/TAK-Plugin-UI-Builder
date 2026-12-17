import { describe, expect, it } from 'vitest';
import { importNodes } from '../src/spec/importNodes';
import { newProject } from '../src/spec/factory';
import type { Project } from '../src/spec/types';

function source(): Project {
  const p = newProject();
  p.state.push({ key: 'callsign', type: 'string' }, { key: 'unused', type: 'number' }, { key: 'ready', type: 'boolean' });
  p.actions.push({ id: 'send', label: 'Send', intent: 'Send the report', kind: 'custom' } as Project['actions'][number]);
  p.screens[0]!.root.children.push({
    id: 'box', kind: 'container', type: 'section', props: { title: 'Report' }, visibleWhen: { key: 'ready', op: 'truthy' },
    children: [
      { id: 'cs', kind: 'element', type: 'textInput', props: { label: 'Callsign' }, bind: 'callsign' },
      { id: 'go', kind: 'element', type: 'button', props: { text: 'Send' }, on: { click: 'send' } },
    ],
  });
  return p;
}

describe('importNodes (R-20)', () => {
  it('copies the elements with free ids and brings the fields and actions they use', () => {
    const from = source();
    const into = newProject();
    into.screens[0]!.root.children.push({ id: 'box', kind: 'element', type: 'label', props: { text: 'taken' } });
    const r = importNodes([from.screens[0]!.root.children[0]!], from, into);
    expect(r.nodes[0]!.id).not.toBe('box');
    expect(r.fields.map((f) => f.key).sort()).toEqual(['callsign', 'ready']);
    expect(r.actions.map((a) => a.id)).toEqual(['send']);
    expect(from.screens[0]!.root.children[0]!.id).toBe('box'); // the source is untouched
  });

  it('reuses a field or action this project already has', () => {
    const from = source();
    const into = newProject();
    into.state.push({ key: 'callsign', type: 'string' });
    into.actions.push({ ...from.actions[0]! });
    const r = importNodes([from.screens[0]!.root.children[0]!], from, into);
    expect(r.fields.map((f) => f.key)).toEqual(['ready']);
    expect(r.actions).toEqual([]);
  });
});
