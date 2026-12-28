// One name at the top of a screen (R-21). The title bar already shows the screen's title, and a
// new banner starts out with the plugin's name, which is usually the same words. This file decides
// which of the two stays; the preview, the mockups and every emitter ask here, so they agree.
//
// The title bar stays, because most apps draw it themselves and a plugin can't remove it. An ATAK
// pane is the exception: ATAK gives it no title bar, so there the banner carries the name.

import type { Project, Screen, Target } from './types';

/** The name on the banner: its own title, else the plugin's name */
export const bannerTitle = (p: Project): string => p.banner?.title?.trim() || p.meta.name || 'My plugin';

/** Whether the banner belongs on this screen: never on dialogs; home = only the launch screen */
export function bannerPlaced(p: Project, s: Screen): boolean {
  if (!p.banner || s.surface === 'dialog') return false;
  return (p.banner.showOn ?? 'home') === 'all' || s.id === p.entry.openScreen;
}

const same = (a: string, b: string) => a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase();
/** A banner on this screen would say the same thing as the screen's title */
export const repeatsTitle = (p: Project, s: Screen): boolean => !!p.banner && same(bannerTitle(p), s.title);

/** The banner is this screen's title bar, so no other one is drawn */
export const bannerIsTitleBar = (p: Project, s: Screen, t: Target): boolean => t === 'atak' && s.surface === 'pane' && bannerPlaced(p, s) && repeatsTitle(p, s);

/** Whether the banner writes its title here, or leaves it to the title bar above it */
export const bannerShowsTitle = (p: Project, s: Screen, t: Target): boolean => !repeatsTitle(p, s) || bannerIsTitleBar(p, s, t);
