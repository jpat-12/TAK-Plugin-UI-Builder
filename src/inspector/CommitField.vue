<script setup lang="ts">
// Text field for values with format rules (ids, keys, packageId, version). Edits stay local
// until Enter/blur, and commit() decides; a rejected value stays red instead of reaching the
// store. This is how schema.ts formats are kept out of the project (see schema.ts header).
import { ref, watch } from 'vue';

const props = defineProps<{ value: string; commit: (v: string) => boolean; hint?: string; mono?: boolean }>();
const draft = ref(props.value);
const bad = ref(false);
watch(() => props.value, (v) => { draft.value = v; bad.value = false; });

function apply() {
  if (draft.value === props.value) { bad.value = false; return; }
  bad.value = !props.commit(draft.value.trim());
  if (!bad.value) draft.value = props.value;
}
</script>

<template>
  <span class="cf">
    <input v-model="draft" :class="{ bad, mono }" spellcheck="false" @keydown.enter="apply" @blur="apply" @keydown.esc="draft = value; bad = false" />
    <small v-if="bad" class="why">{{ hint ?? 'Not allowed: it must be unique and use letters, digits, - or _' }}</small>
  </span>
</template>

<style scoped>
.cf { display: flex; flex-direction: column; gap: 3px; width: 100%; }
input.mono { font-family: var(--mono); font-size: 12.5px; }
input.bad { border-color: var(--err); }
.why { color: var(--err); }
</style>
