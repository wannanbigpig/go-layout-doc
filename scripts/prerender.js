// 用正式的 Vue 页面和 Markdown 渲染、净化流程生成静态正文。
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { guideFiles, guidePath } from '../src/guide-content.js'
import { marked } from 'marked'
import { upgradeLink, upgradeResourcePath, upgradeSnapshotHref } from '../src/upgrade-links.js'

const dom = new JSDOM('', { url: 'https://prerender.invalid/' })
globalThis.window = dom.window
globalThis.document = dom.window.document
globalThis.Element = dom.window.Element
dom.window.matchMedia = () => ({ matches: false })

const server = await createServer({
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
try {
  const home = (await server.ssrLoadModule('/src/App.vue')).default
  const docs = (await server.ssrLoadModule('/src/DocsApp.vue')).default
  const docsTemplate = await readFile('dist/docs/index.html', 'utf8')
  const homeTemplate = await readFile('dist/index.html', 'utf8')

  async function renderPage(component, path, template, id) {
    dom.reconfigure({ url: new URL(path, 'https://prerender.invalid/').href })
    const content = await renderToString(createSSRApp(component))
    const page = new JSDOM(template)
    try {
      const doc = page.window.document
      const root = doc.getElementById(id)
      root.innerHTML = content
      root.setAttribute('data-prerendered', '')
      const heading = doc.querySelector('h1')?.textContent.trim()
      if (!heading) throw new Error(`预渲染缺少正文标题 ${path}`)
      if (id === 'docs-app') {
        if (!doc.querySelector('.doc-content h2')) throw new Error(`预渲染缺少教程正文 ${path}`)
        doc.title = `${heading} · Gin Layout 文档`
      }
      const directory = join('dist', path)
      await mkdir(directory, { recursive: true })
      await writeFile(join(directory, 'index.html'), page.serialize())
    } finally {
      page.window.close()
    }
  }

  await renderPage(home, '/', homeTemplate, 'app')
  for (const guide of Object.keys(guideFiles)) {
    await renderPage(docs, guidePath(guide), docsTemplate, 'docs-app')
  }
  const source = JSON.parse(await readFile('dist/api-current/source.json', 'utf8'))
  if (source.upgradeResources?.length) {
    const resources = JSON.parse(await readFile('dist/api-current/upgrade-resources.json', 'utf8'))
    const { default: createDOMPurify } = await import('dompurify')
    const purifier = createDOMPurify(dom.window)
    for (const filename of source.upgradeResources) {
      const page = new JSDOM(docsTemplate)
      try {
        const doc = page.window.document
        for (const node of doc.querySelectorAll('script, link[rel="modulepreload"]')) node.remove()
        const article = doc.createElement('article')
        article.className = 'doc-article'
        const content = doc.createElement('div')
        content.className = 'doc-content'
        content.innerHTML = purifier.sanitize(marked.parse(resources[filename]))
        const headings = new Map()
        for (const heading of content.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
          const slug = heading.textContent.trim().toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, '').replace(/\s/g, '-')
          const duplicate = headings.get(slug) || 0
          headings.set(slug, duplicate + 1)
          heading.id = duplicate ? `${slug}-${duplicate}` : slug
        }
        for (const link of content.querySelectorAll('a[href]')) {
          link.setAttribute('href', upgradeLink(link.getAttribute('href'), source, '/docs/'))
        }
        const back = doc.createElement('a')
        back.href = upgradeSnapshotHref(source.snapshot)
        back.textContent = `返回 ${source.tag} 升级说明`
        article.append(back, content)
        const main = doc.createElement('main')
        main.style.cssText = 'max-width: 960px; margin: 24px auto; padding: 0 16px'
        main.append(article)
        doc.getElementById('docs-app').append(main)
        doc.title = `${content.querySelector('h1').textContent} · Gin Layout 文档`
        const directory = join('dist', upgradeResourcePath(source, filename))
        await mkdir(directory, { recursive: true })
        await writeFile(join(directory, 'index.html'), page.serialize())
      } finally {
        page.window.close()
      }
    }
  }
  console.log(`已预渲染首页、${Object.keys(guideFiles).length} 篇教程和 ${source.upgradeResources?.length || 0} 篇升级资料`)
} finally {
  await server.close()
  dom.window.close()
}
