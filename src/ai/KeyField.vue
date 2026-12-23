<script setup lang="ts">
// The API key box shared by Describe and Build. Where the key is kept: keys.ts.
import { saveKey } from './keys';

const key = defineModel<string>({ required: true });
const remember = defineModel<boolean>('remember', { required: true });
defineProps<{ disabled?: boolean }>();

function forget() {
  saveKey(null);
  key.value = '';
}
</script>

<template>
  <details class="key" :open="!key">
    <summary>Anthropic API key {{ key ? '✓' : '(needed)' }}</summary>
    <input v-model="key" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" aria-label="Anthropic API key" :disabled="disabled" />
    <label class="chk"><input v-model="remember" type="checkbox" /> Remember on this device</label>
    <button v-if="key" class="link" @click="forget">Forget key</button>
    <p class="muted">Your key is sent only to api.anthropic.com. It's kept for this tab and cleared when you close it, unless you tick "Remember on this device" (then any page on this site can read it until you forget it). <slot /> Don't remember a key on a shared computer. Get a key at console.anthropic.com.</p>
  </details>
</template>

<style scoped>
.key { border: 1px solid var(--line); border-radius: 6px; padding: 6px 10px; margin: 8px 0; font-size: 13px; }
summary { cursor: pointer; }
input[type='password'] { width: 100%; font: inherit; padding: 8px; margin-top: 6px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--fg); }
.chk { display: inline-flex; gap: 6px; align-items: center; margin: 6px 12px 0 0; font-size: 12px; }
.link { border: 0; background: none; color: var(--err); cursor: pointer; font: inherit; font-size: 12px; padding: 0; }
.muted { color: var(--muted); font-size: 11px; }
</style>
