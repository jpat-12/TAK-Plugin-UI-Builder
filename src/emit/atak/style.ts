// The drawables and colors behind a designer's style (spec/style.ts) on ATAK. Plain framework
// shapes, so they need no extra library inside ATAK's process.

import { PHONE } from '../../spec/style';
import type { Style } from '../../spec/types';
import type { FileMap } from '../common';

const HEAD = '<?xml version="1.0" encoding="utf-8"?>';
const NS = 'xmlns:android="http://schemas.android.com/apk/res/android"';

/** One rounded rectangle; ns only when it is the file's root element */
function shape(fill: string, radius: number, indent = '', ns = true, extra: string[] = []): string[] {
  return [`${indent}<shape ${ns ? `${NS} ` : ''}android:shape="rectangle">`, `${indent}    <solid android:color="${fill}" />`,
    `${indent}    <corners android:radius="${radius}dp" />`, ...extra.map((x) => `${indent}    ${x}`), `${indent}</shape>`];
}
const file = (note: string, lines: string[]) => [HEAD, `<!-- ${note} -->`, ...lines, ''].join('\n');

/** Extra colors a style's layouts and shapes use. Rounded sits on ATAK's own pane color, so its fills are see-through white. */
export function atakStyleColors(prefix: string, style: Style | undefined): string[] {
  if (!style) return [];
  const c: Record<string, string> = style === 'phone'
    ? { bg: PHONE.bg, group: PHONE.group, text: PHONE.fg, hint: PHONE.placeholder, button: PHONE.button, input: '#17FFFFFF', switch_on: PHONE.on, switch_off: PHONE.track, segment: PHONE.segment, segment_on: PHONE.thumb }
    : { group: '#0FFFFFFF', text: '#F2F2F2', hint: '#8A8A8A', button: '#26FFFFFF', input: '#1AFFFFFF', switch_off: '#555555' };
  return Object.entries(c).map(([k, v]) => `    <color name="${prefix}_${k}">${v.toUpperCase()}</color>`);
}

export function atakShapes(prefix: string, style: Style | undefined): FileMap {
  if (!style) return {};
  const phone = style === 'phone';
  const color = (n: string) => `@color/${prefix}_${n}`;
  const out: FileMap = {};
  const put = (name: string, note: string, lines: string[]) => { out[`app/src/main/res/drawable/${prefix}_${name}.xml`] = file(note, lines); };

  // half of the 48dp minimum height makes a button a full pill
  for (const [kind, fill] of [['primary', 'primary'], ['danger', 'danger'], ['secondary', 'button']] as const) {
    put(`btn_${kind}`, `A ${kind} button; ripples on touch.`, [`<ripple ${NS} android:color="#40FFFFFF">`, '    <item>', ...shape(color(fill), phone ? 12 : 24, '        ', false), '    </item>', '</ripple>']);
  }
  put('input_bg', 'The box behind a text field or drop-down.', shape(color('input'), phone ? 10 : 14));
  put('chevron', 'The arrow of a drop-down.', [`<vector ${NS} android:width="12dp" android:height="12dp" android:viewportWidth="12" android:viewportHeight="12">`,
    `    <path android:pathData="M2,4 L6,8 L10,4" android:strokeWidth="1.8" android:strokeLineCap="round" android:strokeColor="${color('muted')}" />`, '</vector>']);
  put('section_bg', phone ? 'A group of rows.' : 'A section.', shape(color('group'), phone ? 12 : 20));
  put('badge', 'Status badge; the Views class tints it per option color.', shape('#6B7280', phone ? 7 : 20));
  put('switch_thumb', 'The knob of a switch. The see-through edge keeps it clear of the track.', [`<shape ${NS} android:shape="oval">`, '    <solid android:color="#FFFFFF" />', '    <size android:width="28dp" android:height="28dp" />', '    <stroke android:width="3dp" android:color="#00000000" />', '</shape>']);
  put('switch_track', 'The track of a switch, on and off.', [`<selector ${NS}>`,
    '    <item android:state_checked="true">', ...shape(color(phone ? 'switch_on' : 'accent'), 14, '        ', false, ['<size android:height="28dp" />']), '    </item>',
    '    <item>', ...shape(color('switch_off'), 14, '        ', false, ['<size android:height="28dp" />']), '    </item>', '</selector>']);
  if (phone) {
    // textAlignment only works in apps that support right-to-left; the item style's gravity always does
    out[`app/src/main/res/values/${prefix}_styles.xml`] = file('Puts a drop-down\'s value on the right of its row.', ['<resources>',
      `    <style name="${prefix}_row_spinner">`, `        <item name="android:spinnerItemStyle">@style/${prefix}_row_spinner_value</item>`, '    </style>',
      `    <style name="${prefix}_row_spinner_value">`, '        <item name="android:gravity">end|center_vertical</item>', '        <item name="android:textSize">15sp</item>',
      `        <item name="android:textColor">${color('muted')}</item>`, '    </style>', '</resources>']);
    put('group_divider', 'The hairline between two rows of a group.', [`<inset ${NS} android:insetLeft="14dp">`, '    <shape android:shape="rectangle">', `        <solid android:color="${color('divider')}" />`, '        <size android:height="1dp" />', '    </shape>', '</inset>']);
    put('segment_bg', 'The bar behind a few choices side by side.', shape(color('segment'), 9));
    put('segment', 'One choice in the bar: raised when it is the chosen one.', [`<selector ${NS}>`, '    <item android:state_checked="true">', ...shape(color('segment_on'), 7, '        ', false), '    </item>', '    <item android:drawable="@android:color/transparent" />', '</selector>']);
  } else {
    put('chip', 'One choice of a radio group.', shape(color('input'), 20));
  }
  return out;
}
