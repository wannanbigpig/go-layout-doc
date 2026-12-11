import { createApp, createSSRApp } from 'vue'
import './docs-style.css'
import DocsApp from './DocsApp.vue'

const root = document.querySelector('#docs-app')
if (root.hasAttribute('data-prerendered')) {
  const article = root.querySelector('.doc-article[data-guide]')
  const initialGuide = {
    id: article.dataset.guide,
    html: article.querySelector('.doc-content').innerHTML,
    outline: Array.from(root.querySelectorAll('.docs-outline a[href^="#section-"]'), (link) => ({
      id: link.hash.slice(1),
      level: link.classList.contains('level-2') ? 2 : 3,
      title: link.textContent,
    })),
  }
  createSSRApp(DocsApp, { initialGuide }).mount(root)
} else {
  createApp(DocsApp).mount(root)
}
