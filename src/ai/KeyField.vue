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
    <summary>Anthropic API key {{ key ? '(saved)' : '(needed)' }}</summary>
    <input v-model="key" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" aria-label="Anthropic API key" :disabled="disabled" />
    <label class="chk"><input v-model="remember" type="checkbox" /> Remember on this device</label>
    <button v-if="key" class="link" @click="forget">Forget key</button>
    <p class="muted">Your key is sent only to api.anthropic.com. It's kept for this tab and cleared when you close it, unless you tick "Remember on this device" (then any page on this site can read it until you forget it). <slot /> Don't remember a key on a shared computer. Get a key at console.anthropic.com.</p>
  </details>
</template>

<style scoped>
.key { border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); padding: 12px 0; margin: 14px 0; }
summary { font-weight: 650; }
input[type='password'] { padding: 8px 10px; margin-top: 10px; }
.chk { display: inline-flex; gap: 8px; align-items: center; margin: 10px 14px 0 0; }
.link { color: var(--err) !important; }
.muted { color: var(--muted); font-size: 12.5px; margin: 10px 0 0; }
</style>
