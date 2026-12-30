// The designer's launch icon, colors and banner reach the generated code on every target, not
// only the mockups. Structural checks here; the compile/run tests (emit-*.test.ts) also build a
// branded variant of every template.

import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { emitScaffold, IMAGES, scaffoldImages } from '../src/emit';
import { atakImages, emitAtak } from '../src/emit/atak';
import { cloudtakImages, emitCloudtak } from '../src/emit/cloudtak';
import { assertEmittable, bannerPlan, dataUrlBytes } from '../src/emit/common';
import { emitTakx, takxImages } from '../src/emit/takx';
import { emitWeartak, weartakImages } from '../src/emit/weartak';
import { emitWebtak } from '../src/emit/webtak';
import { emitWintak, wintakImages } from '../src/emit/wintak';
import { handoffFiles } from '../src/export/package';
import { loadProject } from '../src/spec/load';
import { TARGETS, type Project, type Style } from '../src/spec/types';
import { countCards } from '../src/spec/weartak';
import { SAMPLES } from './samples';
import { BANNER, branded, ICON, LOGO, styledRaw, styledRaws } from './branded';

const tpl = (id: string) => SAMPLES.find((t) => t.id === id)!.raw;
const plain = (id: string): Project => {
  // The field starter ships branded; strip it so this is the unbranded case.
  const raw = JSON.parse(JSON.stringify(tpl(id))) as { entry: Record<string, unknown>; theme?: unknown; banner?: unknown };
  delete raw.entry.iconImage;
  delete raw.theme;
  delete raw.banner;
  const r = loadProject(raw);
  if (!r.ok) throw new Error('bad template');
  return r.project;
};
const load = (raw: unknown): Project => {
  const r = loadProject(raw);
  if (!r.ok) throw new Error('bad template');
  return r.project;
};
const allTargets = (p: Project): Project => ({ ...p, meta: { ...p.meta, targets: [...TARGETS] } });

const xmlOk = (src: string) => new JSDOM(src, { contentType: 'text/xml' }).window.document.getElementsByTagName('parsererror').length === 0;

describe('look: no branding, no change', () => {
  it('a project without icon, colors or banner gets no look files on any target', () => {
    for (const t of SAMPLES) {
      const p = allTargets(plain(t.id));
      const paths = Object.values(emitScaffold(p)).flatMap((fm) => Object.keys(fm ?? {}));
      expect(paths.filter((x) => /look|Look|PluginTheme|PluginBanner|_banner/.test(x)), t.id).toEqual([]);
      expect(scaffoldImages(p)).toEqual({});
    }
  });
});

describe('look: ATAK', () => {
  const p = branded(tpl('status-board'));
  const files = emitAtak(p);
  const prefix = 'statusboard';
  it('colors.xml carries the designer\'s colors, with readable text on main buttons', () => {
    const colors = files[`app/src/main/res/values/${prefix}_colors.xml`]!;
    expect(colors).toContain(`<color name="${prefix}_accent">#FF8800</color>`);
    expect(colors).toContain(`<color name="${prefix}_primary">#FFD200</color>`);
    expect(colors).toContain(`<color name="${prefix}_primary_text">#000000</color>`); // yellow fill → black text
    expect(colors).toContain(`<color name="${prefix}_header">#123456</color>`);
    expect(colors).toContain(`<color name="${prefix}_banner_bg">#123456</color>`); // banner falls back to the title bar color
    expect(colors).toContain(`<color name="${prefix}_banner_text">#ffffff</color>`);
  });
  it('primary buttons use the primary text color', () => {
    const layouts = Object.entries(files).filter(([k]) => k.includes('/layout/')).map(([, v]) => v).join('\n');
    expect(layouts).toContain(`android:textColor="@color/${prefix}_primary_text"`);
  });
  it('the banner layout is included on every pane screen and shows both logos', () => {
    const banner = files[`app/src/main/res/layout/${prefix}_banner.xml`]!;
    expect(xmlOk(banner)).toBe(true);
    expect(banner).toContain(`android:src="@drawable/${prefix}_icon"`);
    expect(banner).toContain(`android:src="@drawable/${prefix}_banner_right"`);
    expect(banner).toContain(`@string/${prefix}__banner_title`);
    expect(banner).toContain('android:gravity="center_horizontal"');
    for (const s of p.screens.filter((x) => x.surface !== 'settings')) {
      const xml = Object.entries(files).find(([k]) => k.endsWith(`/layout/${prefix}_screen_${s.id.replace(/-/g, '_')}.xml`))?.[1];
      if (!xml) continue;
      expect(xmlOk(xml), s.id).toBe(true);
      expect(xml.includes(`<include layout="@layout/${prefix}_banner" />`), s.id).toBe(s.surface !== 'dialog');
      expect(xml.match(/xmlns:android=/g)?.length, `${s.id}: one namespace declaration`).toBe(1);
    }
    expect(files[`app/src/main/res/values/${prefix}_strings.xml`]).toContain(`<string name="${prefix}__banner_title">County SAR</string>`);
  });
  it('pictures land as drawables and SCAFFOLD.md says to use the icon for the toolbar tool', () => {
    expect(atakImages(p)).toEqual({
      icon: `app/src/main/res/drawable/${prefix}_icon.png`,
      'banner-right': `app/src/main/res/drawable/${prefix}_banner_right.png`,
    });
    expect(files['SCAFFOLD.md']).toContain(`R.drawable.${prefix}_icon`);
  });
  it('every @drawable/@color/@string/@layout reference resolves, branded or not', () => {
    for (const t of SAMPLES) {
      for (const q of [plain(t.id), branded(t.raw), ...styledRaws(t.raw).map(([, raw]) => load(raw))]) {
        const fm = emitAtak(q);
        const images = Object.values(atakImages(q));
        const have = new Set<string>();
        for (const path of [...Object.keys(fm), ...images]) {
          const m = /res\/(layout|drawable|xml)\/([a-z0-9_]+)\.(xml|png)$/.exec(path);
          if (m) have.add(`${m[1]}/${m[2]}`);
        }
        for (const [path, body] of Object.entries(fm)) {
          if (!path.endsWith('.xml')) continue;
          expect(xmlOk(body), path).toBe(true);
          for (const m of body.matchAll(/<(color|string|string-array) name="([a-z0-9_]+)"/g)) have.add(`${m[1] === 'string-array' ? 'array' : m[1]}/${m[2]}`);
        }
        for (const [path, body] of Object.entries(fm)) {
          for (const m of body.matchAll(/@(drawable|color|string|layout|array)\/([a-z0-9_]+)/g)) {
            if (m[1] === 'drawable' && !m[2]!.startsWith(q.meta.packageId.split('.').pop()!)) continue; // framework / template drawables
            expect(have.has(`${m[1]}/${m[2]}`), `${t.id} ${path}: @${m[1]}/${m[2]}`).toBe(true);
          }
        }
      }
    }
  }, 30_000);
});

describe('look: CloudTAK', () => {
  const p = branded(tpl('status-board'));
  const files = emitCloudtak(p);
  it('look.css scopes the colors as Tabler variables', () => {
    const css = files['plugin/look.css']!;
    expect(css).toContain('.plugin-statusboard {');
    expect(css).toContain('--tblr-primary: #FF8800;');
    expect(css).toContain('--tblr-primary-rgb: 255, 136, 0;');
    expect(css).toContain('--tblr-btn-bg: #FFD200;');
    expect(css).toContain('--tblr-btn-color: #000000;');
    expect(css).toContain('--plugin-header: #123456;');
    expect(css).toContain('text-align: center;');
  });
  it('panels include look.css; banner screens render PluginBanner', () => {
    for (const [path, body] of Object.entries(files)) {
      if (!path.endsWith('Panel.vue')) continue;
      expect(body, path).toContain('<style src="../look.css"></style>');
      expect(body, path).toContain('plugin-statusboard');
    }
    const banner = files['plugin/components/PluginBanner.vue']!;
    expect(banner).toContain("new URL('../assets/icon.png', import.meta.url).href");
    expect(banner).toContain("new URL('../assets/banner-right.png', import.meta.url).href");
    expect(banner).toContain('County SAR');
    const home = files['plugin/components/BoardPanel.vue']!;
    expect(home).toContain('<PluginBanner />');
    expect(home).toContain("import PluginBanner from './PluginBanner.vue';");
  });
  it('pictures are under plugin/assets/, matching the URLs', () => {
    expect(cloudtakImages(p)).toEqual({ icon: 'plugin/assets/icon.png', 'banner-right': 'plugin/assets/banner-right.png' });
    expect(files['SCAFFOLD.md']).toContain('assets/icon.png');
  });
  it('SCAFFOLD.md links the CloudTAK plugin guide', () => {
    expect(files['SCAFFOLD.md']).toContain('https://github.com/jpat-12/CloudTAK-Plugin-Development/blob/main/AGENTS.md');
  });
});

describe('look: WebTAK', () => {
  const p = branded(tpl('status-board'));
  const files = emitWebtak(p);
  it('styles.js uses the designer\'s colors in place of the defaults', () => {
    const css = files['plugin/src/styles.js']!;
    expect(css).toContain('.takui-statusboard-btn.primary { background: #FFD200; border-color: #FFD200; color: #000000; }');
    expect(css).toContain('border-bottom: 2px solid #FF8800;');
    expect(css).toContain('background: #123456; color: #ffffff;');
    expect(css).not.toContain('#0d6efd');
  });
  it('look.js exports the pictures as PNG data: URLs and builds the banner', () => {
    const look = files['plugin/src/look.js']!;
    expect(look).toContain(`export const ICON = ${JSON.stringify(ICON)};`);
    expect(look).toContain(`export const BANNER_RIGHT = ${JSON.stringify(LOGO)};`);
    expect(look).not.toContain('BANNER_LEFT'); // the left logo is the launch icon
    expect(look).toContain('export function banner(showTitle = true)');
    expect(files['plugin/src/panel-board.js']).toContain('root.append(banner());');
  });
});

describe('look: WinTAK', () => {
  const p = branded(tpl('status-board'));
  const files = emitWintak(p);
  it('PluginTheme.xaml defines every brush the views use', () => {
    const theme = files['Views/PluginTheme.xaml']!;
    expect(xmlOk(theme)).toBe(true);
    const keys = new Set([...theme.matchAll(/x:Key="(\w+)"/g)].map((m) => m[1]));
    for (const [path, body] of Object.entries(files)) {
      if (!path.endsWith('.xaml')) continue;
      expect(xmlOk(body), path).toBe(true);
      const own = new Set([...body.matchAll(/x:Key="(\w+)"/g)].map((m) => m[1]));
      for (const m of body.matchAll(/\{StaticResource (\w+)\}/g)) expect(keys.has(m[1]) || own.has(m[1]), `${path}: ${m[1]}`).toBe(true);
      if (path !== 'Views/PluginTheme.xaml') expect(body, path).toContain('<ResourceDictionary Source="PluginTheme.xaml" />');
    }
    expect(theme).toContain('<SolidColorBrush x:Key="PluginPrimary" Color="#FFD200" />');
    expect(theme).toContain('<SolidColorBrush x:Key="PluginPrimaryText" Color="#000000" />');
  });
  it('the banner is docked on top of pane screens and its pictures are under Assets/', () => {
    const banner = files['Views/PluginBanner.xaml']!;
    expect(banner).toContain('Source="../Assets/icon.png"');
    expect(banner).toContain('Source="../Assets/banner-right.png"');
    expect(banner).toContain('Text="County SAR"');
    expect(files['Views/PluginBanner.xaml.cs']).toContain('public partial class PluginBanner : UserControl');
    expect(files['Views/BoardView.xaml']).toContain('<v:PluginBanner DockPanel.Dock="Top" />');
    expect(wintakImages(p)).toEqual({ icon: 'Assets/icon.png', 'banner-right': 'Assets/banner-right.png' });
  });
});

describe('look: TAKX', () => {
  const p = branded(tpl('status-board'));
  const files = emitTakx(p);
  const dir = 'src/main/java/org/example/statusboard/ui';
  it('Look.java holds the colors and the banner; panels use them', () => {
    const look = files[`${dir}/Look.java`]!;
    expect(look).toContain('public static final Color ACCENT = new Color(0xFF8800);');
    expect(look).toContain('public static final Color PRIMARY_TEXT = new Color(0x000000);');
    expect(look).toContain('logo("statusboard.png")'); // the left logo is the launch icon resource
    expect(look).toContain('logo("statusboard-banner-right.png")');
    expect(files[`${dir}/BoardPanel.java`]).toContain('add(Look.banner(true), BorderLayout.NORTH);');
    expect(Object.values(files).join('\n')).toContain('setBackground(Look.PRIMARY);');
  });
  it('the launch icon is the @PluginSpecification iconPath resource', () => {
    expect(takxImages(p)).toEqual({ icon: 'src/main/resources/statusboard.png', 'banner-right': 'src/main/resources/statusboard-banner-right.png' });
    expect(files['src/main/java/org/example/statusboard/TeamStatusBoardPlugin.java']).toContain('iconPath = "statusboard.png"');
  });
});

describe('look: WearTAK', () => {
  const p = branded(tpl('status-board'));
  const files = emitWeartak(p);
  it('the banner is a title card on each page and is counted against the card limit', () => {
    const ui = Object.entries(files).find(([k]) => k.endsWith('HostedUi.kt'))![1];
    expect(ui).toContain('status(cards, "#banner", "County SAR", "Team status")');
    const s = p.screens.find((x) => x.id === p.entry.openScreen)!;
    expect(countCards(p, s)).toBe(countCards(plain('status-board'), s) + 1);
  });
  it('the launch icon becomes the app drawable; logos and colors are explained as host-drawn', () => {
    expect(weartakImages(p)).toEqual({ icon: 'app/src/main/res/drawable/statusboard_icon.png' });
    expect(files['SCAFFOLD.md']).toContain('@drawable/statusboard_icon');
    expect(files['SCAFFOLD.md']).toContain("WearTAK's own colors");
  });
});

describe('look: styles', () => {
  const styled = (id: string, style: Style) => load(styledRaw(tpl(id), style));
  it('no style, no style files; an unknown style is refused', () => {
    const bare = allTargets(plain('status-board'));
    expect(Object.values(emitScaffold(bare)).flatMap((fm) => Object.keys(fm ?? {})).filter((x) => /Shapes|_btn_|_switch_/.test(x))).toEqual([]);
    expect(() => assertEmittable({ ...bare, theme: { style: 'x{}' as Style } })).toThrow(/style/);
  });
  it('ATAK: the phone style groups neighboring fields and drops the design\'s dividers', () => {
    const xml = Object.entries(emitAtak(styled('incident-report', 'phone'))).find(([k]) => k.endsWith('_screen_report.xml'))![1];
    expect(xml.match(/android:showDividers="middle"/g)).toHaveLength(1); // seven fields, one group
    expect(xml).toContain('_page_title"');
    expect(xml).not.toContain('android:background="@color/incidentreportphone_divider"');
    expect(Object.values(emitAtak(styled('incident-report', 'rounded'))).join('\n')).not.toContain('showDividers');
  });
  it('ATAK: a settings screen is ATAK\'s own list, so it gets no style', () => {
    const files = emitAtak(styled('event-cad', 'phone'));
    expect(Object.entries(files).find(([k]) => k.includes('/xml/'))![1]).not.toMatch(/_section_bg|_group/);
  });
  it('WinTAK: every named style and brush a view uses is defined', () => {
    for (const t of SAMPLES) for (const [k, raw] of styledRaws(t.raw)) {
      const files = emitWintak(load(raw));
      const keys = new Set([...files['Views/PluginTheme.xaml']!.matchAll(/x:Key="(\w+)"/g)].map((m) => m[1]));
      for (const [path, body] of Object.entries(files)) {
        if (!path.endsWith('.xaml')) continue;
        expect(xmlOk(body), `${t.id} ${k} ${path}`).toBe(true);
        for (const m of body.matchAll(/\{StaticResource (\w+)\}/g)) expect(keys.has(m[1]) || m[1] === 'BoolToVis', `${t.id} ${k} ${path}: ${m[1]}`).toBe(true);
      }
    }
  }, 30_000);
  it('the designer\'s colors win over the phone style\'s', () => {
    const p = load(styledRaw(tpl('status-board'), 'phone', true));
    expect(Object.values(emitAtak(p)).join('\n')).toContain('_primary">#FFD200<');
    expect(emitWintak(p)['Views/PluginTheme.xaml']).toContain('x:Key="PluginPrimary" Color="#FFD200"');
    expect(Object.values(emitTakx(p)).join('\n')).toContain('PRIMARY = new Color(0xFFD200)');
    expect(emitWebtak(p)['plugin/src/styles.js']).toContain('.primary { background: #FFD200;');
  });
  it('WearTAK draws the page itself, so its code doesn\'t change', () => {
    const kt = (p: Project) => Object.entries(emitWeartak(p)).filter(([k]) => k.endsWith('.kt')).map(([, v]) => v);
    const p = plain('status-board');
    expect(kt({ ...p, theme: { style: 'phone' } })).toEqual(kt(p));
  });
});

describe('look: handoff zip and safety', () => {
  it('the zip carries each scaffold\'s pictures as PNG bytes at the paths its code uses', () => {
    const p = allTargets(branded(tpl('status-board')));
    const files = handoffFiles(p, '2026-01-01', []);
    const icon = dataUrlBytes(ICON);
    const logo = dataUrlBytes(LOGO);
    for (const t of TARGETS) {
      for (const [ref, path] of Object.entries(IMAGES[t]!(p))) {
        expect(files[`scaffold/${t}/${path}`], `${t} ${ref}`).toEqual(ref === 'icon' ? icon : logo);
      }
    }
    expect(files['scaffold/cloudtak/plugin/assets/icon.png']).toEqual(icon);
    // PNG signature
    expect(Array.from(icon.slice(0, 4))).toEqual([137, 80, 78, 71]);
  });
  it('a banner logo set to "icon" without an uploaded icon is left out, not a broken reference', () => {
    const p = branded(tpl('status-board'), { icon: null });
    expect(bannerPlan(p)!.left).toBeUndefined();
    expect(emitAtak(p)['app/src/main/res/layout/statusboard_banner.xml']).not.toContain('@drawable/statusboard_icon');
    expect(emitCloudtak(p)['plugin/components/PluginBanner.vue']).not.toContain('icon.png');
    expect(atakImages(p)).toEqual({ 'banner-right': 'app/src/main/res/drawable/statusboard_banner_right.png' });
  });
  it('refuses pictures that are not PNG data: URLs and colors that are not #RRGGBB (live store, before code exists)', () => {
    const p = branded(tpl('status-board'));
    expect(() => assertEmittable({ ...p, entry: { ...p.entry, iconImage: 'data:image/svg+xml;base64,PHN2Zz4=' } })).toThrow(/launch icon picture/);
    expect(() => assertEmittable({ ...p, banner: { ...BANNER, right: "data:image/png;base64,AAAA');alert(1);//" } })).toThrow(/banner logo picture/);
    expect(() => assertEmittable({ ...p, theme: { accent: 'red; } body { display: none' } })).toThrow(/color/);
    expect(() => assertEmittable({ ...p, banner: { ...BANNER, align: 'center" onload="x' as 'center' } })).toThrow(/banner setting/);
  });
});
