// R-21: the plugin's name showed twice at the top, in the title bar and again on the banner under it.
// One name per screen, in the preview and in every app's generated code.

import { describe, expect, it } from 'vitest';
import { emitAtak } from '../src/emit/atak';
import { emitCloudtak } from '../src/emit/cloudtak';
import { bannerOn } from '../src/emit/common';
import { emitTakx } from '../src/emit/takx';
import { emitWeartak } from '../src/emit/weartak';
import { emitWebtak } from '../src/emit/webtak';
import { emitWintak } from '../src/emit/wintak';
import { buildHandoff } from '../src/export/handoff';
import { bannerFor } from '../src/skins/banner';
import { bannerIsTitleBar, bannerShowsTitle } from '../src/spec/banner';
import { newProject } from '../src/spec/factory';
import { TARGETS, type Banner, type Project, type Target } from '../src/spec/types';
import { validateProject } from '../src/spec/validate';
import { countCards } from '../src/spec/weartak';

const make = (banner: Banner, targets: Target[] = [...TARGETS]): Project => {
  const p = newProject();
  p.meta.name = 'Shift Log';
  p.screens[0]!.title = 'Shift Log';
  p.meta.targets = targets;
  p.screens.push({ id: 'more', title: 'More', surface: 'pane', root: { id: 'more-root', kind: 'container', type: 'stack', props: {}, children: [] } });
  p.banner = banner;
  return p;
};
const file = (files: Record<string, string>, end: string) => Object.entries(files).find(([k]) => k.endsWith(end))![1];
const bannerWarnings = (p: Project) => validateProject(p).filter((i) => i.path === '/banner/title');

describe('one name at the top of a screen', () => {
  const p = make({ subtitle: 'County SAR', showOn: 'all' });
  const [home, more] = [p.screens[0]!, p.screens[1]!];

  it('a title bar or the banner shows the name, never both and never neither', () => {
    for (const t of TARGETS) {
      const bar = !bannerIsTitleBar(p, home, t);
      expect([bar, bannerFor(p, home, t)!.title === 'Shift Log'].filter(Boolean), t).toHaveLength(1);
      expect(bar, t).toBe(t !== 'atak'); // ATAK draws no title bar on a pane
      expect(bannerFor(p, home, t)!.subtitle, t).toBe('County SAR');
      // a screen with its own title keeps the plugin's name on the banner
      expect(bannerIsTitleBar(p, more, t), t).toBe(false);
      expect(bannerFor(p, more, t)!.title, t).toBe('Shift Log');
    }
  });

  it('ignores case and spacing, and leaves a different banner title alone', () => {
    expect(bannerShowsTitle(make({ title: ' shift  LOG ' }), home, 'webtak')).toBe(false);
    expect(bannerShowsTitle(make({ title: 'County SAR' }), home, 'webtak')).toBe(true);
  });

  it('generated code follows the same rule', () => {
    const webtak = emitWebtak(p);
    expect(file(webtak, 'panel-main.js')).toContain('root.append(banner(false));');
    expect(file(webtak, 'panel-more.js')).toContain('root.append(banner());');
    const cloudtak = emitCloudtak(p);
    expect(file(cloudtak, 'MainPanel.vue')).toContain('<PluginBanner :show-title="false" />');
    expect(file(cloudtak, 'MorePanel.vue')).toContain('<PluginBanner />');
    const takx = emitTakx(p);
    expect(file(takx, 'MainPanel.java')).toContain('Look.banner(false)');
    expect(file(takx, 'MorePanel.java')).toContain('Look.banner(true)');
    const wintak = emitWintak(p);
    expect(file(wintak, 'MainView.xaml')).toContain('<v:PluginBanner DockPanel.Dock="Top" ShowTitle="False" />');
    expect(file(wintak, 'MoreView.xaml')).toContain('<v:PluginBanner DockPanel.Dock="Top" />');
    const watch = file(emitWeartak(p), 'HostedUi.kt');
    expect(watch).toContain('status(cards, "#banner", "County SAR")');
    expect(watch).toContain('status(cards, "#banner", "Shift Log", "County SAR")');
    const atak = emitAtak(p);
    expect(file(atak, '_strings.xml')).toContain('__banner_title">Shift Log<');
    expect(file(atak, '_screen_main.xml')).toContain('_banner"');
  });

  it('a banner with nothing left to show is left out, and the Problems bar says why', () => {
    const bare = make({});
    for (const t of TARGETS) {
      expect(bannerFor(bare, bare.screens[0]!, t) !== null, t).toBe(t === 'atak');
      if (t !== 'weartak') expect(bannerOn(bare, bare.screens[0]!, t), t).toBe(t === 'atak');
    }
    const { banner: _, ...plain } = bare;
    expect(countCards(bare, bare.screens[0]!)).toBe(countCards(plain, bare.screens[0]!));
    expect(bannerWarnings(bare)[0]?.message).toMatch(/nothing to show on the "Shift Log" screen/);
    expect(bannerWarnings(make({}, ['atak']))).toEqual([]);
    expect(bannerWarnings(p)).toEqual([]);
  });

  it('the handoff tells the agent to show the name once', () => {
    expect(buildHandoff(p, { generatedAt: '2026-01-01' })).toContain('**Show that name once.** `main` has the same title.');
    expect(buildHandoff(make({ title: 'County SAR' }), { generatedAt: '2026-01-01' })).not.toContain('Show that name once');
  });
});
