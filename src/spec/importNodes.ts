// Copy elements from another project into this one (R-20). An element is only useful with
// what it points at, so the state fields it binds to or shows on, and the actions its events
// run, come along too, unless this project already has a field or action with that key/id:
// then the element uses the existing one, which is usually what the person wants when two
// projects share a design.

import { cloneWithNewIds } from './factory';
import { allNodeIds, walk } from './tree';
import type { Action, Node, Project, StateField } from './types';

export interface ImportResult {
  nodes: Node[];
  fields: StateField[];
  actions: Action[];
}

/** What `nodes` (from `from`) need, cloned with ids that are free in `into`. `into` is not changed. */
export function importNodes(nodes: Node[], from: Project, into: Project): ImportResult {
  const taken = allNodeIds(into);
  const copies = nodes.map((n) => cloneWithNewIds(n, taken));
  const keys = new Set<string>();
  const actionIds = new Set<string>();
  for (const n of copies) {
    for (const x of walk(n)) {
      if (x.bind && !x.bind.startsWith('$item.')) keys.add(x.bind);
      if (x.visibleWhen?.key && !x.visibleWhen.key.startsWith('$item.')) keys.add(x.visibleWhen.key);
      for (const a of Object.values(x.on ?? {})) actionIds.add(a);
    }
  }
  const haveKeys = new Set(into.state.map((f) => f.key));
  const haveActions = new Set(into.actions.map((a) => a.id));
  return {
    nodes: copies,
    fields: from.state.filter((f) => keys.has(f.key) && !haveKeys.has(f.key)).map((f) => structuredClone(f)),
    actions: from.actions.filter((a) => actionIds.has(a.id) && !haveActions.has(a.id)).map((a) => structuredClone(a)),
  };
}
