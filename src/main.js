import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import './assets/tokens.css'
import './assets/main.css'
// Ícones: sólida completa; "regular" e "brands" enxutas (ver scripts/gerar-icones.mjs)
import '@fortawesome/fontawesome-free/css/fontawesome.css'
import '@fortawesome/fontawesome-free/css/solid.css'
import './assets/icones/regular.css'
import './assets/icones/brands.css'
import { iniciarLayoutMode } from './composables/useLayoutMode.js'

// 👇 PWA: confere atualizações e avisa o usuário (ver AtualizacaoBanner.vue)
import { iniciarAtualizacaoApp, iniciarRecuperacaoChunk } from './services/atualizacaoApp.js'
import { iniciarCapturaErros } from './services/erros.js'
iniciarCapturaErros()
iniciarRecuperacaoChunk()
iniciarAtualizacaoApp()

// Define cedo (antes de montar) se o layout é de desktop ou de celular
iniciarLayoutMode()

createApp(App)
  .use(createPinia())
  .mount('#app')