// Test helper: a template with the designer's branding set: launch icon, all three colors and a
// banner with both logos (left = the launch icon, right = its own picture). The pictures are tiny
// synthetic PNGs generated here, not real artwork.

import { deflateSync } from 'node:zlib';
import { loadProject } from '../src/spec/load';
import { STYLES, type Banner, type Project, type Style, type Theme } from '../src/spec/types';

/** A valid w×h RGBA PNG filled with one color (CRCs computed, so decoders accept it) */
export function pngDataUrl(w = 2, h = 2, rgba: [number, number, number, number] = [200, 30, 30, 255]): string {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => rgba).flat())]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

export const ICON = pngDataUrl(4, 4, [255, 136, 0, 255]);
export const LOGO = pngDataUrl(6, 3, [0, 90, 160, 255]);
export const THEME: Theme = { accent: '#FF8800', primary: '#FFD200', header: '#123456' };
export const BANNER: Banner = { title: 'County SAR', subtitle: 'Team status', left: 'icon', right: LOGO, align: 'center', showOn: 'all' };

/** The raw template JSON with branding added (before loading, so the schema checks it too) */
export function brandRaw(raw: unknown, extra: { theme?: Theme; banner?: Banner; icon?: string | null } = {}): unknown {
  const o = JSON.parse(JSON.stringify(raw)) as { entry: Record<string, unknown>; theme?: Theme; banner?: Banner };
  if (extra.icon !== null) o.entry.iconImage = extra.icon ?? ICON;
  o.theme = extra.theme ?? THEME;
  o.banner = extra.banner ?? BANNER;
  return o;
}

/** Branding whose banner has no title of its own on a plugin named like its home screen, so the title bar and
 *  the banner would say the same thing (R-21). Its own package id: TAKX and WinTAK compile every variant together. */
export function repeatRaw(raw: unknown): unknown {
  const { title: _, ...banner } = BANNER;
  const o = brandRaw(raw, { banner }) as { meta: { name: string; packageId: string }; entry: { openScreen: string }; screens: { id: string; title: string }[] };
  o.meta.name = o.screens.find((s) => s.id === o.entry.openScreen)!.title;
  o.meta.packageId += 'repeat';
  return o;
}

export function branded(raw: unknown, extra?: Parameters<typeof brandRaw>[1]): Project {
  const r = loadProject(brandRaw(raw, extra));
  if (!r.ok) throw new Error('branded template failed to load');
  return r.project;
}

/** A designer's style (rounded, phone) on a template, with the branding too when asked. Own package id, as above. */
export function styledRaw(raw: unknown, style: Style, brand = false): unknown {
  const o = JSON.parse(JSON.stringify(brand ? brandRaw(raw) : raw)) as { meta: { packageId: string }; theme?: Theme };
  o.theme = brand ? { ...o.theme, style } : { style };
  o.meta.packageId += style + (brand ? 'branded' : '');
  return o;
}
/** Every style, plain and branded: what the compile tests add to their variants */
export const styledRaws = (raw: unknown): [string, unknown][] => STYLES.flatMap((s) => [[s, styledRaw(raw, s)], [`${s}, branded`, styledRaw(raw, s, true)]] as [string, unknown][]);
