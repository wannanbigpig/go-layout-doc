import { createApp, createSSRApp } from 'vue'
import './style.css'
import App from './App.vue'

const root = document.querySelector('#app')
const createSiteApp = root.hasAttribute('data-prerendered') ? createSSRApp : createApp
createSiteApp(App).mount(root)
