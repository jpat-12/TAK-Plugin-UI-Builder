/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<object, object, unknown>;
  export default component;
}

interface ImportMetaEnv {
  /** "dev" or "weartak" for a preview build (served at /dev/ or /weartak/); unset for the live site */
  readonly VITE_CHANNEL?: string;
}
