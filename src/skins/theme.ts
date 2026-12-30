// The project's custom colors (Project.theme) as preview CSS variables. Every skin reads the
// same --k-* variables (base.css); the theme files derive borders, table heads and title
// lines from --k-accent / --k-primary, so overriding these few recolors every platform's
// preview and mockup consistently. Unset colors keep the platform's own default.

import { textOn } from '../spec/color';
import { PHONE } from '../spec/style';
import type { Style, Theme } from '../spec/types';

const PHONE_VARS: Record<string, string> = {
  '--k-bg': PHONE.bg, '--k-bg2': PHONE.group, '--k-line': PHONE.line, '--k-fg': PHONE.fg, '--k-fg2': PHONE.muted, '--k-placeholder': PHONE.placeholder,
  '--k-accent': PHONE.accent, '--k-primary': PHONE.primary, '--k-btn': PHONE.button, '--k-danger': PHONE.danger, '--k-track': PHONE.track,
  '--k-head': PHONE.group, '--k-th': PHONE.muted, '--k-on': PHONE.on, '--k-seg': PHONE.segment, '--k-thumb': PHONE.thumb,
};

/** style: the one this screen is drawn in (styleOn), whose shapes are in styles.css */
export function themeVars(theme: Theme | undefined, style?: Style): Record<string, string> {
  const v: Record<string, string> = style === 'phone' ? { ...PHONE_VARS } : {};
  if (theme?.accent) v['--k-accent'] = theme.accent;
  if (theme?.primary) Object.assign(v, { '--k-primary': theme.primary, '--k-primary-fg': textOn(theme.primary) });
  if (theme?.header) Object.assign(v, { '--k-titlebar': theme.header, '--k-title-fg': textOn(theme.header) });
  return v;
}
