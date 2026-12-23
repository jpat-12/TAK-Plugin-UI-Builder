// Builder UI state shared across panels (not part of the project). Lives outside the store
// because it never changes the design and never belongs in undo history.

import { ref } from 'vue';

export type LeftTab = 'add' | 'data' | 'actions' | 'code' | 'json';
export const leftTab = ref<LeftTab>('add');

/** New-project setup wizard (TopBar "New…", and on a first visit) */
export const wizardOpen = ref(false);
/** Where the wizard opens: the start-point cards, or straight to importing an existing plugin */
export const wizardStart = ref<'pick' | 'import'>('pick');

/** "Describe a screen" (Claude draft) dialog */
export const draftOpen = ref(false);

/** "Build plugin" dialog */
export const buildOpen = ref(false);

/** One-shot signals the guided tour waits on (events that leave no trace in the project) */
export const signals = ref({ saved: false });
