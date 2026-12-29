import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './app/App.vue';
import { EDITION } from './export/edition';

if (EDITION === 'mil') document.title += ' (MIL)';

createApp(App).use(createPinia()).mount('#app');
