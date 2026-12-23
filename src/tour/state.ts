import { ref } from 'vue';

/**
 * Two tours share one overlay (Tour.vue):
 * - 'build': the hands-on lesson. Starts from a blank project and builds a small plugin.
 * - 'orient': a short look around that leaves the project alone. Runs right after the
 *   new-project wizard so the user isn't dropped onto a screen full of buttons.
 */
export type TourMode = 'build' | 'orient';

export const tourActive = ref(false);
export const tourMode = ref<TourMode>('build');

export function startTour(mode: TourMode) {
  tourMode.value = mode;
  tourActive.value = true;
}

// Per-browser flags. `takui:toured` predates the wizard: anyone who has it has used the builder.
const WELCOMED = 'takui:welcomed';
const ORIENTED = 'takui:oriented';
const has = (k: string) => { try { return !!localStorage.getItem(k); } catch { return true; } };
const mark = (k: string) => { try { localStorage.setItem(k, '1'); } catch { /* per-viewer convenience */ } };

/** First time this browser opens the builder: greet with the wizard */
export const isFirstVisit = () => !has(WELCOMED) && !has('takui:toured');
export const markWelcomed = () => mark(WELCOMED);
/** The wizard's "Show me around" box starts ticked until the look-around has been seen once */
export const hasOriented = () => has(ORIENTED);
export const markOriented = () => mark(ORIENTED);
export const markToured = () => mark('takui:toured');
