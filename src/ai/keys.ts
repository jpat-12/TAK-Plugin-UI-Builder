// API key storage, kept apart from client.ts so the UI can read/forget the key without
// loading the Anthropic SDK (which is lazy-loaded on first draft to keep the main bundle small).
//
// Where the key lives: sessionStorage by default, localStorage only if the user ticks
// "Remember on this device". The site is served from a GitHub Pages origin that every other
// Pages site of the same account shares, and localStorage is readable by any page on that
// origin, in any tab, until someone clears it. sessionStorage belongs to this one tab and is
// gone when the tab closes, so by default a key isn't left on the machine or visible to another
// page opened later. It still survives a reload, which a plain in-memory variable wouldn't
// (and losing a typed key on every refresh would push people to paste it somewhere worse).

const KEY_STORAGE = 'takui:anthropic-key';
export const MODEL = 'claude-opus-5-5';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const store = (name: 'sessionStorage' | 'localStorage'): Store | null => {
  try { return globalThis[name] ?? null; } catch { return null; /* storage blocked */ }
};
const get = (s: Store | null) => { try { return s?.getItem(KEY_STORAGE) ?? ''; } catch { return ''; } };
const set = (s: Store | null, v: string | null) => {
  try { if (v) s?.setItem(KEY_STORAGE, v); else s?.removeItem(KEY_STORAGE); } catch { /* storage blocked: key lives only in the form */ }
};

/** This tab's key, else one remembered on this device */
export function loadKey(): string {
  return get(store('sessionStorage')) || get(store('localStorage'));
}

/** Was the key saved with "Remember on this device"? */
export function isRemembered(): boolean {
  return !!get(store('localStorage'));
}

/** Keep the key for this tab; also on this device only if `remember`. null forgets it everywhere. */
export function saveKey(key: string | null, remember = false): void {
  set(store('sessionStorage'), key);
  set(store('localStorage'), key && remember ? key : null);
}
