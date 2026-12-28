// What the home banner looks like on a given screen: a pure function of the Project, used by
// the canvas preview and the mockup renderer alike (one source, so they can't disagree).

import { bannerPlaced, bannerShowsTitle, bannerTitle } from '../spec/banner';
import { textOn } from '../spec/color';
import type { BannerLogo, Project, Screen, Target } from '../spec/types';

export interface BannerLook {
  /** '' where the title bar above already shows the same name */
  title: string;
  subtitle: string;
  /** image src, or null = draw a placeholder tile with `initial` (icon chosen but not uploaded) */
  left?: string | null;
  right?: string | null;
  initial: string;
  align: 'left' | 'center';
  /** explicit colors; unset = the skin's own --k-head / text colors */
  bg?: string;
  fg?: string;
}

/** The banner for this screen, or null when it doesn't show there or has nothing to show (dialogs never get one) */
export function bannerFor(p: Project, s: Screen, t: Target): BannerLook | null {
  const b = p.banner;
  if (!b || !bannerPlaced(p, s)) return null;
  const logo = (l: BannerLogo | undefined) => (l === undefined ? undefined : l === 'icon' ? (p.entry.iconImage ?? null) : l);
  const bg = b.background ?? p.theme?.header;
  const name = bannerTitle(p);
  const title = bannerShowsTitle(p, s, t) ? name : '';
  const subtitle = b.subtitle?.trim() ?? '';
  if (!title && !subtitle && !b.left && !b.right) return null;
  return {
    title, subtitle,
    left: logo(b.left), right: logo(b.right), initial: name.slice(0, 1).toUpperCase(),
    align: b.align ?? 'left',
    ...(bg ? { bg, fg: textOn(bg) } : {}),
  };
}
