// How the WearTAK host shows a design: shared by the validator (card limits) and the WearTAK
// emitter, so the warning and the generated code can't disagree about what becomes a card.
//
// Read from source, not guessed (2026-11-29):
//   - plugin SDK aegorsuch/weartak-plugin-sdk @ bd4ec11: MainUiCardParcel (STATUS | KEY_VALUE_LIST |
//     ACTION; cardId, title, subtitle, content), MainUiActionContract (TEXT chip or ICON in
//     NOTE | BLOODHOUND | STOP | TARGET | BACK; BODY or HEADER_END; actionGroup), WearTakPluginContract
//     (MAX_MAIN_UI_CARDS 16, MAX_SETTINGS_FIELDS 32), SettingsFieldTypes (TOGGLE | STRING | SELECT | NUMBER)
//   - host aegorsuch/weartak-wearos @ 1524217: HostedPluginMainUiPage.kt draws each card as a bold
//     title (+ subtitle), an ACTION card as a Chip, and up to 3 consecutive same-group ICON cards in
//     one row. It ignores KEY_VALUE_LIST content and getMainUiState(), so live values go in subtitles.
// A plugin gets ONE hosted page plus the host's settings page, so the generated code switches the
// page's cards between pane/dialog screens itself (navigate actions) and puts a BACK icon in the header.

import { bannerShowsTitle } from './banner';
import { componentSpec } from './catalog';
import { walk } from './tree';
import type { ContainerNode, ElementNode, Node, Project, Screen, StateField } from './types';

export const WEARTAK_MAX_CARDS = 16;
export const WEARTAK_MAX_SETTINGS_FIELDS = 32;

export const WEARTAK_ICONS = ['NOTE', 'BLOODHOUND', 'STOP', 'TARGET', 'BACK'] as const;
export type WearIcon = (typeof WEARTAK_ICONS)[number];

/** The SDK's five host-drawn icons, matched from the designer's free-text icon hint */
export function wearIcon(hint: unknown): WearIcon | undefined {
  const h = String(hint ?? '').toLowerCase();
  if (/\b(note|edit|pencil|write)\b/.test(h)) return 'NOTE';
  if (/\b(bloodhound|bearing|range|track)\b/.test(h)) return 'BLOODHOUND';
  if (/\b(stop|cancel|halt|end)\b/.test(h)) return 'STOP';
  if (/\b(target|crosshairs?|lock|locate|center|me)\b/.test(h)) return 'TARGET';
  if (/\b(back|left|return|previous)\b/.test(h)) return 'BACK';
  return undefined;
}

/**
 * What one element becomes on the hosted page:
 *   status — a STATUS card (title + live subtitle)      chip — an ACTION card drawn as a chip
 *   action — an ACTION card with title + subtitle + chip icon — an ACTION card drawn as an SDK icon
 *   toggle — a chip that flips a boolean                 cycle — a chip that steps through choices
 *   map    — a chip that shows a point on the watch map  none — nothing (comment only)
 */
export type CardRole = 'status' | 'chip' | 'action' | 'icon' | 'toggle' | 'cycle' | 'map' | 'none';

export function optionsFor(n: ElementNode, f: StateField | undefined): { value: string; label: string }[] {
  if (f?.type === 'enum') return (f.options ?? []).map((o) => ({ value: o.value, label: o.label || o.value }));
  const list = n.props.options;
  return Array.isArray(list) ? list.map((v) => ({ value: v, label: v })) : [];
}

export function elementRole(n: ElementNode, f: StateField | undefined, inList: boolean): CardRole {
  const p = n.props;
  switch (n.type) {
    case 'heading': case 'empty-state': return String(p.text ?? '').trim() ? 'status' : 'none';
    case 'label': return n.bind || String(p.text ?? '').trim() ? 'status' : 'none';
    case 'button': return 'chip';
    case 'icon-button': return wearIcon(p.icon) ? 'icon' : 'chip';
    case 'checkbox': case 'toggle': return !inList && f?.type === 'boolean' ? 'toggle' : 'status';
    case 'dropdown': case 'radio-group': return !inList && f && optionsFor(n, f).length ? 'cycle' : 'status';
    case 'map-item-ref': return n.on?.click ? 'action' : 'status';
    case 'open-on-map': return 'map';
    case 'image': case 'divider': case 'chat-send': case 'table': return 'none';
    default: return componentSpec('element', n.type) ? 'status' : 'none';
  }
}

/** Hosted settings field type for an input on a settings screen; undefined = not a settings field */
export function settingsFieldType(n: ElementNode, f: StateField | undefined): 'TOGGLE' | 'STRING' | 'SELECT' | 'NUMBER' | undefined {
  if (!f || !n.bind || n.bind.startsWith('$')) return undefined;
  switch (n.type) {
    case 'checkbox': case 'toggle': return f.type === 'boolean' ? 'TOGGLE' : undefined;
    case 'text-input': case 'text-area': return f.type === 'string' ? 'STRING' : undefined;
    case 'number-input': case 'slider': return f.type === 'number' ? 'NUMBER' : undefined;
    case 'dropdown': case 'radio-group': return optionsFor(n, f).length ? 'SELECT' : undefined;
    default: return undefined;
  }
}

/** Screens that become a hosted page (settings screens go to the host's settings page instead) */
export const weartakPages = (p: Project): Screen[] => p.screens.filter((s) => s.surface !== 'settings');

/** The page the plugin menu opens: the launch button's screen, else the first page */
export function weartakHome(p: Project): string | undefined {
  const pages = weartakPages(p);
  return pages.find((s) => s.id === p.entry.openScreen)?.id ?? pages[0]?.id;
}

const hidden = (n: Node) => n.targetOverrides?.weartak?.hidden === true;
/** A container with a title (section, collapsible, tab page) gets a heading card */
export const headingTitle = (c: ContainerNode) => String(c.targetOverrides?.weartak?.props?.title ?? c.props.title ?? '').trim();

/**
 * Cards a page needs with every condition true. Lists count one row (its summary card plus any
 * buttons in the row); at runtime each item adds a row, and the generated code stops at the limit
 * with a "+N more" card.
 */
export function countCards(p: Project, screen: Screen): number {
  const field = (key: string | undefined) => (key && !key.startsWith('$') ? p.state.find((s) => s.key === key) : undefined);
  const count = (n: Node, inList: boolean, isRoot: boolean): number => {
    if (hidden(n)) return 0;
    if (n.kind === 'container') {
      if (n.type === 'list') {
        let rowChips = 0;
        for (const c of n.children) for (const d of walk(c)) {
          if (d.kind === 'element' && !hidden(d) && ['chip', 'icon', 'map'].includes(elementRole(d, undefined, true))) rowChips++;
        }
        return (isRoot ? 0 : headingTitle(n) ? 1 : 0) + 1 + rowChips;
      }
      const own = !isRoot && headingTitle(n) ? 1 : 0;
      return own + n.children.reduce((a, c) => a + count(c, inList, false), 0);
    }
    if (n.type === 'table') return 1;
    return elementRole(n, field(n.bind), inList) === 'none' ? 0 : 1;
  };
  const back = screen.id === weartakHome(p) ? 0 : 1;
  return back + (weartakBanner(p, screen) ? 1 : 0) + count(screen.root, false, true);
}

/** The banner is a title card at the top of the page (the host draws no logos or colors). Home = the page the
 *  plugin menu opens; all = every page except dialogs, matching the preview. */
export function weartakBanner(p: Project, screen: Screen): boolean {
  if (!p.banner || screen.surface !== 'pane') return false;
  // the page title already says it, and there's no second line to show
  if (!bannerShowsTitle(p, screen, 'weartak') && !p.banner.subtitle?.trim()) return false;
  return (p.banner.showOn ?? 'home') === 'all' || screen.id === weartakHome(p);
}

/** Settings inputs across settings screens, one field per data field (the SDK rejects duplicate ids) */
export function settingsFields(p: Project): { node: ElementNode; field: StateField; type: 'TOGGLE' | 'STRING' | 'SELECT' | 'NUMBER' }[] {
  const out: { node: ElementNode; field: StateField; type: 'TOGGLE' | 'STRING' | 'SELECT' | 'NUMBER' }[] = [];
  const seen = new Set<string>();
  for (const s of p.screens) {
    if (s.surface !== 'settings') continue;
    for (const n of walk(s.root)) {
      if (n.kind !== 'element' || hidden(n) || !n.bind) continue;
      const field = p.state.find((f) => f.key === n.bind);
      const type = settingsFieldType(n, field);
      if (!field || !type || seen.has(field.key)) continue;
      seen.add(field.key);
      out.push({ node: n, field, type });
    }
  }
  return out;
}
