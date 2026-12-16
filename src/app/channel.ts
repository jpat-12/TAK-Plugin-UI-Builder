// Which copy of the site this is. Preview copies (built with VITE_CHANNEL=dev or weartak, served
// at <live url>/dev/ or <live url>/weartak/) share the live site's browser storage, because all
// are on the same origin. So each preview autosaves under its own key: trying a preview feature
// (a field the live version doesn't know yet) can never break someone's live autosave.

export type Channel = 'live' | 'dev' | 'weartak';
const env = import.meta.env.VITE_CHANNEL;
export const CHANNEL: Channel = env === 'dev' || env === 'weartak' ? env : 'live';

/** Tag shown in the top bar of a preview copy */
export const CHANNEL_TAG: Record<Channel, string> = { live: '', dev: 'DEV PREVIEW', weartak: 'WEARTAK PREVIEW' };

/** Autosave key per channel. Live keeps the original key, so existing autosaves are untouched. */
export const storageKeyFor = (channel: Channel) => (channel === 'live' ? 'takui:v1' : `takui-${channel}:v1`);
