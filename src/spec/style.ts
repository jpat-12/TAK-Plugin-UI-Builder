// The screen styles a designer can pick (Project.theme.style). The preview and every emitter
// read the same colors and the same grouping rules from here, so they can't drift apart.
//
//   (unset)  the platform's own look
//   rounded  the platform's own colors with curved buttons, boxes and inputs
//   phone    grouped rows like a phone's settings: label on the left, value on the right
//
// A style only reaches what the plugin draws. WearTAK draws the plugin's page itself, and an
// ATAK settings screen is ATAK's own preference list, so neither can follow one.

import { hiddenOn, withOverrides } from './overrides';
import type { Node, Project, Screen, Style, Target } from './types';

export const STYLE_NAMES: Record<Style, string> = { rounded: 'Rounded', phone: 'Phone style' };

/** Colors the phone style brings along; the designer's own colors still win */
export const PHONE = {
  bg: '#0e1012', group: '#1f2226', line: '#363b41', fg: '#f4f5f6', muted: '#9aa1a9', placeholder: '#737a82',
  accent: '#5aa9ff', primary: '#2673d9', button: '#2d3238', danger: '#c93a34', on: '#2f9e5b', track: '#454b53',
  segment: '#2b2f35', thumb: '#59616b',
} as const;

/** The style a screen is drawn in on a platform; undefined = the platform's own look */
export function styleOn(p: Project, s: Screen, t: Target): Style | undefined {
  if (t === 'weartak' || (t === 'atak' && s.surface === 'settings')) return undefined;
  return p.theme?.style;
}

/** Components the phone style draws as a row of a group */
const ROWS = new Set(['text-input', 'number-input', 'text-area', 'dropdown', 'checkbox', 'toggle', 'radio-group', 'datetime',
  'color-picker', 'slider', 'map-point-picker', 'coordinate-field', 'contact-picker', 'cot-type-picker', 'data-package-attach']);
/** Rows whose value needs the full width, so it sits under the label */
const STACKED = new Set(['text-area', 'slider', 'radio-group', 'map-point-picker', 'data-package-attach']);
/** Blocks whose children run down the screen, so neighbors can share a group */
const VERTICAL = new Set(['stack', 'section', 'collapsible', 'scroll']);

export const isPhoneRow = (n: Node) => n.kind === 'element' && ROWS.has(n.type);
export const isStacked = (n: Node) => STACKED.has(n.type);

/** Up to four short choices side by side fit one segmented bar; more stay as ordinary choices */
export const isSegmented = (n: Node, options: { label: string }[]) =>
  n.type === 'radio-group' && n.props.horizontal === true && options.length > 1 && options.length <= 4
  && options.reduce((sum, o) => sum + o.label.length, 0) <= 40;

/** A block's children, with neighboring rows gathered into groups (phone style). Children hidden on
 *  the platform don't split a group. The groups replace dividers, so callers leave those out. */
export function phoneGroups(c: Node, t: Target): Node[][] {
  if (c.kind !== 'container') return [];
  const out: Node[][] = [];
  let open = false;
  for (const ch of c.children) {
    const n = withOverrides(ch, t);
    const hidden = hiddenOn(n, t);
    const row = !hidden && VERTICAL.has(c.type) && isPhoneRow(n);
    if (open && (row || hidden)) out[out.length - 1]!.push(ch);
    else out.push([ch]);
    if (!hidden) open = row;
  }
  return out;
}
