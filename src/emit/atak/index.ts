// ATAK emitter entry: Project → files under scaffold/atak/, laid out like an ATAK plugin
// module (app/src/main/...) so they can be copied straight into a template.

import { PHONE, STYLE_NAMES } from '../../spec/style';
import type { Project } from '../../spec/types';
import { bannerOn, bannerPlan, HEADER_NOTE, lookOf, presentImages, shortName, type FileMap, type ImagePaths, type ImageRef } from '../common';
import { actionsJava, buildModel, pluginStateJava, screenViewsJava } from './java';
import { atakShapes, atakStyleColors } from './style';
import { pascalScreen, planScreen, prefsXml, resourcesXml, type ResSink } from './layout';

const drawableName = (prefix: string, ref: ImageRef) => `${prefix}_${ref.replace('-', '_')}`;

/** Uploaded pictures as drawables (PNG files written next to the generated code by the handoff zip) */
export function atakImages(p: Project): ImagePaths {
  const prefix = shortName(p);
  const at = (ref: ImageRef) => `app/src/main/res/drawable/${drawableName(prefix, ref)}.png`;
  return presentImages(p, { icon: at('icon'), 'banner-left': at('banner-left'), 'banner-right': at('banner-right') });
}

/** The banner strip every bannered screen <include>s: logos, title (+ subtitle), and a highlight-colored line under it */
function bannerXml(p: Project, res: ResSink): string {
  const b = bannerPlan(p)!;
  const prefix = res.prefix;
  // double underscore: snake() never makes one, so these can't collide with a component's strings
  res.strings.set(`${prefix}__banner_title`, b.title);
  if (b.subtitle) res.strings.set(`${prefix}__banner_subtitle`, b.subtitle);
  const gravity = b.align === 'center' ? 'center_horizontal' : 'start';
  const logo = (ref: ImageRef | undefined, side: 'left' | 'right') => (ref
    ? [`        <ImageView android:id="@+id/${prefix}_banner_${side}" android:layout_width="wrap_content" android:layout_height="44dp"`,
      `            android:adjustViewBounds="true" android:scaleType="fitCenter" android:src="@drawable/${drawableName(prefix, ref)}"`,
      `            android:importantForAccessibility="no"${side === 'right' ? ' android:layout_marginStart="8dp"' : ''} />`]
    : []);
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<!-- The plugin\'s banner (ui-spec "banner"): <include>d at the top of each screen that shows it. -->',
    '<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"',
    `    android:id="@+id/${prefix}_banner" android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="vertical">`,
    `    <LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal"`,
    `        android:gravity="center_vertical" android:padding="8dp" android:background="@color/${prefix}_banner_bg">`,
    ...logo(b.left, 'left'),
    `        <LinearLayout android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1" android:orientation="vertical"`,
    `            android:gravity="${gravity}"${b.left ? ' android:layout_marginStart="8dp"' : ''}>`,
    `            <TextView android:id="@+id/${prefix}_banner_title" android:layout_width="wrap_content" android:layout_height="wrap_content"`,
    `                android:text="@string/${prefix}__banner_title" android:textSize="18sp" android:textStyle="bold" android:textColor="@color/${prefix}_banner_text" />`,
    ...(b.subtitle ? [`            <TextView android:id="@+id/${prefix}_banner_subtitle" android:layout_width="wrap_content" android:layout_height="wrap_content"`,
      `                android:text="@string/${prefix}__banner_subtitle" android:textSize="12sp" android:textColor="@color/${prefix}_banner_text" />`] : []),
    '        </LinearLayout>',
    ...logo(b.right, 'right'),
    '    </LinearLayout>',
    `    <View android:layout_width="match_parent" android:layout_height="2dp" android:background="@color/${prefix}_accent" />`,
    '</LinearLayout>', '',
  ].join('\n');
}

export function emitAtak(p: Project): FileMap {
  const prefix = shortName(p);
  const res: ResSink = { prefix, strings: new Map(), arrays: new Map() };
  const model = buildModel(p);
  const javaDir = `app/src/main/java/${model.pkg.replace(/\./g, '/')}`;
  const files: FileMap = {};
  const screens: string[] = [];
  const look = lookOf(p);
  const style = p.theme?.style;
  const banner = bannerPlan(p);
  const images = atakImages(p);
  if (banner) files[`app/src/main/res/layout/${prefix}_banner.xml`] = bannerXml(p, res);

  for (const s of p.screens) {
    if (s.surface === 'settings') {
      const name = `${prefix}_prefs_${s.id.replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase()}`;
      files[`app/src/main/res/xml/${name}.xml`] = prefsXml(p, s, res, (k) => `${p.meta.packageId}.${k}`);
      screens.push(`- **${s.title}** (settings) → \`res/xml/${name}.xml\`: register it as the plugin's ATAK settings screen; its keys match \`PluginState.load()\`.`);
      continue;
    }
    const plan = planScreen(p, s, res, !!banner && bannerOn(p, s, 'atak'));
    const cls = `${pascalScreen(s)}Views`;
    files[`app/src/main/res/layout/${plan.layout}.xml`] = plan.xml;
    for (const r of plan.rows) files[`app/src/main/res/layout/${r.name}.xml`] = r.xml;
    files[`${javaDir}/${cls}.java`] = screenViewsJava(p, model, plan, cls);
    screens.push(`- **${s.title}** (${s.surface}) → \`R.layout.${plan.layout}\` + \`${cls}\`${p.entry.openScreen === s.id ? ' (opened by the toolbar tool)' : ''}`);
  }

  files[`${javaDir}/PluginState.java`] = pluginStateJava(p, model);
  files[`${javaDir}/Actions.java`] = actionsJava(p, model);
  files[`app/src/main/res/values/${prefix}_strings.xml`] = resourcesXml(res);
  files[`app/src/main/res/values/${prefix}_colors.xml`] = [
    '<?xml version="1.0" encoding="utf-8"?>', '<resources>',
    `    <color name="${prefix}_accent">${look.accent ?? (style === 'phone' ? PHONE.accent.toUpperCase() : '#33B5E5')}</color>`,
    `    <color name="${prefix}_primary">${look.primary ?? (style === 'phone' ? PHONE.primary.toUpperCase() : '#2C5F73')}</color>`,
    ...(look.primary ? [`    <color name="${prefix}_primary_text">${look.primaryText}</color>`] : []),
    ...(look.header ? [`    <color name="${prefix}_header">${look.header}</color>`, `    <color name="${prefix}_header_text">${look.headerText}</color>`] : []),
    ...(banner ? [`    <color name="${prefix}_banner_bg">${banner.bg ?? '#262626'}</color>`, `    <color name="${prefix}_banner_text">${banner.fg ?? '#FFFFFF'}</color>`] : []),
    `    <color name="${prefix}_danger">${style === 'phone' ? PHONE.danger.toUpperCase() : '#C62828'}</color>`,
    `    <color name="${prefix}_muted">${style === 'phone' ? PHONE.muted.toUpperCase() : '#A8A8A8'}</color>`,
    `    <color name="${prefix}_divider">${style === 'phone' ? PHONE.line.toUpperCase() : '#3A3A3A'}</color>`,
    ...atakStyleColors(prefix, style),
    '</resources>', ''].join('\n');
  files[`app/src/main/res/drawable/${prefix}_badge.xml`] = [
    '<?xml version="1.0" encoding="utf-8"?>', '<!-- Status badge pill; the Views class tints it per option color. -->',
    '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">',
    '    <solid android:color="#6B7280" />', '    <corners android:radius="10dp" />', '</shape>', ''].join('\n');
  files[`app/src/main/res/drawable/${prefix}_section_bg.xml`] = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">',
    '    <solid android:color="#262626" />', '    <stroke android:width="1dp" android:color="#3A3A3A" />', '    <corners android:radius="3dp" />', '</shape>', ''].join('\n');

  // a style's own shapes; they also replace the badge and section shapes above
  Object.assign(files, atakShapes(prefix, style));

  files['SCAFFOLD.md'] = [
    `# ATAK scaffold: ${p.meta.name}`, '', HEADER_NOTE, '',
    'Copy `app/` over the plugin template\'s `app/` (nothing here overwrites template files: every resource is prefixed',
    `\`${prefix}_\` and the Java lives in \`${model.pkg}\`). Then:`, '',
    '1. **Package:** the Java imports `' + p.meta.packageId + '.R`. If the template\'s namespace differs, change that import (or the namespace).',
    '2. **State + actions:** create one `PluginState` (call `load(prefs)` on start, `save(editor)` on change) and one `Actions` implementation,',
    '   usually in the drop-down receiver. Each `Actions` method\'s Javadoc is the designer\'s description: implement exactly that.',
    '3. **Screens:** inflate each layout with `PluginLayoutInflater.inflate(pluginContext, R.layout.…, null)` (not `LayoutInflater`, which',
    '   resolves ATAK\'s resources) and wrap it: `new XViews(root, state, actions)`. Call `views.render()` after changing state elsewhere.',
    '4. **Approximations** are marked in the XML with a comment ("no stock ATAK widget"). Refine them to match the mockups.',
    ...lookSteps(p, prefix, images), '',
    '## Screens', '', ...screens, '',
    '## Verified', '',
    'The builder\'s test suite compiles this scaffold for its sample projects with `aapt2` + `javac` against `android.jar`',
    '(no ATAK SDK needed), so the files are syntactically valid Android. Wiring into ATAK still needs the SDK.', '',
  ].join('\n');
  return files;
}

/** SCAFFOLD.md steps for the designer's launch icon, colors and banner (only the parts the project sets) */
function lookSteps(p: Project, prefix: string, images: ImagePaths): string[] {
  const out: string[] = [];
  if (images.icon) out.push(`5. **Launch icon:** \`res/drawable/${drawableName(prefix, 'icon')}.png\` is the designer's icon. Use \`R.drawable.${drawableName(prefix, 'icon')}\` for the toolbar tool (the tool descriptor's icon) and the manifest's \`android:icon\`, in place of the template's stock icon.`);
  const look = lookOf(p);
  if (Object.keys(look).length) {
    out.push(`${out.length + 5}. **Colors** are in \`values/${prefix}_colors.xml\` (\`${prefix}_accent\`, \`${prefix}_primary\`${look.primary ? `, \`${prefix}_primary_text\`` : ''}${look.header ? `, \`${prefix}_header\`/\`${prefix}_header_text\` for the pane's title bar if the template draws one` : ''}). Layouts reference them; don't copy hex values.`);
  }
  if (p.theme?.style) {
    out.push(`${out.length + 5}. **Style: ${STYLE_NAMES[p.theme.style]}.** The shapes are drawables (\`drawable/${prefix}_btn_*.xml\`, \`${prefix}_input_bg.xml\`, \`${prefix}_section_bg.xml\`, …) that the layouts already use. Keep them, and give any view you add the same ones.${p.theme.style === 'phone' ? ' Each pane\'s layout starts with its page title, so don\'t add another one.' : ''}${p.screens.some((s) => s.surface === 'settings') ? ' ATAK settings screens are drawn by ATAK and keep its look.' : ''}`);
  }
  if (p.banner) {
    const settings = p.screens.some((s) => s.surface === 'settings' && bannerOn(p, s, 'atak'));
    out.push(`${out.length + 5}. **Banner:** \`layout/${prefix}_banner.xml\` is \`<include>\`d at the top of each screen that shows it.${settings ? ' ATAK settings screens are PreferenceScreens and can\'t include a layout: they don\'t get the banner.' : ''}`);
  }
  return out;
}
