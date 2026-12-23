<template>
  <div class="docs-shell">
    <div class="reading-progress" :style="{ transform: `scaleX(${readingProgress})` }" aria-hidden="true"></div>
    <header ref="header" class="docs-header" :inert="!!panel">
      <div class="docs-header-inner">
        <a class="docs-brand" href="/" aria-label="返回 Gin Layout 首页">
          <img :src="theme === 'dark' ? '/gin-layout-mark-dark.svg' : '/gin-layout-mark.svg'" alt="Gin Layout Logo" />
          <span>Gin Layout</span>
          <b>DOCS</b>
        </a>
        <nav class="docs-header-actions" aria-label="主导航">
          <a href="/">官网首页</a>
          <a href="/api/">API 目录</a>
          <a href="https://github.com/wannanbigpig/gin-layout" target="_blank" rel="noreferrer">GitHub<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M4.5 4H12v7.5" /></svg></a>
          <ThemeToggle :theme="theme" @click="handleThemeToggle" />
        </nav>
      </div>
      <div class="docs-toolbar">
        <button type="button" class="guide-trigger" :aria-expanded="panel === 'guides'" aria-controls="guides" aria-label="选择文档" @click="showPanel('guides')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h12" /></svg>
          <span>当前文档</span><b>{{ currentGuide.title }}</b>
        </button>
        <button type="button" class="search-trigger" aria-label="搜索文档" aria-controls="guides" @click="showPanel('guides', true)">
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.5" /><path d="m13 13 4 4" /></svg>
          <span>搜索文档</span>
        </button>
        <button type="button" :aria-expanded="panel === 'outline'" aria-controls="outline" @click="showPanel('outline')">
          本页内容<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5" /></svg>
        </button>
      </div>
    </header>

    <div class="docs-layout" :data-panel="panel || null">
      <div v-if="panel" class="docs-backdrop" aria-hidden="true" @click="closePanel"></div>
      <aside id="guides" class="docs-sidebar" aria-label="文档目录" :role="panel === 'guides' ? 'dialog' : null" :aria-modal="panel === 'guides' || null">
        <div class="drawer-heading">
          文档目录
          <button type="button" aria-label="关闭文档目录" @click="closePanel">×</button>
        </div>
        <label class="docs-search">
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.5" /><path d="m13 13 4 4" /></svg>
          <input ref="searchInput" v-model.trim="searchQuery" type="search" placeholder="搜索文档正文与标题" aria-label="搜索文档" @keydown.enter="openFirstResult" />
          <kbd v-if="!searchQuery">/</kbd>
        </label>

        <div v-if="searchQuery" class="search-summary">
          <span role="status">{{ searchLoading ? '正在搜索正文…' : `搜索结果 · ${searchResults.length}` }}</span>
          <button type="button" @click="clearSearch">清空搜索</button>
        </div>
        <nav ref="guideNav" :aria-label="searchQuery ? '文档搜索结果' : '文档目录'" :class="{ searching: searchQuery }">
          <template v-for="group in filteredGroups" :key="group.name">
            <span class="nav-group">{{ group.name }}</span>
            <a
              v-for="guide in group.guides"
              :key="guide.id"
              :href="guidePath(guide.id, guide.hash)"
              :class="{ active: guide.id === currentGuide.id }"
              :aria-current="guide.id === currentGuide.id ? 'page' : undefined"
              @click="followGuide($event, guide.id, guide.hash)"
            >
              <span>{{ guide.index }}</span>
              <div>
                <b>{{ guide.title }}</b>
                <small v-if="guide.snippet">
                  <template v-for="(part, index) in snippetParts(guide.snippet)" :key="index">
                    <mark v-if="index === 1">{{ part }}</mark>
                    <template v-else>{{ part }}</template>
                  </template>
                </small>
                <small v-else>{{ guide.shortTitle }}</small>
              </div>
            </a>
          </template>
          <p v-if="!searchLoading && filteredGroups.length === 0" class="nav-empty" role="status">未找到匹配内容，请更换关键词。</p>
          <p v-if="searchQuery && searchError" class="nav-empty" role="alert">部分文档未能加载。<button type="button" @click="loadSearchIndex">重试搜索</button></p>
        </nav>

      </aside>

      <main class="docs-main" :inert="!!panel">
        <Transition name="doc-fade" mode="out-in" @after-enter="handleContentReady">
          <article :key="currentGuide.id" class="doc-article" :data-guide="currentGuide.id">
            <div class="doc-meta">
              <span>{{ currentGuide.category }}</span>
              <span><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" /><path d="M10 5.8v4.4l2.8 1.8" /></svg>{{ currentGuide.readingTime }} 分钟阅读</span>
              <a :href="currentGuide.sourceUrl" target="_blank" rel="noreferrer">在 GitHub 查看 Markdown<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M4.5 4H12v7.5" /></svg></a>
            </div>

            <div v-if="loadingContent" class="doc-loading">
              <div class="loading-spinner"></div>
              <span>加载教程内容...</span>
            </div>
            <div v-else-if="contentError" class="doc-loading doc-error" role="alert">
              <span>教程内容加载失败，请重试。</span>
              <button type="button" @click="loadGuideContent(currentGuide.id)">重新加载</button>
            </div>
            <div v-else class="doc-content" @click="handleContentClick" v-guide-html="renderedContent"></div>

            <footer class="doc-pager">
              <a v-if="previousGuide" :href="guidePath(previousGuide.id)" @click="followGuide($event, previousGuide.id)"><span>上一篇</span><b>← {{ previousGuide.title }}</b></a>
              <span v-else></span>
              <a v-if="nextGuide" :href="guidePath(nextGuide.id)" @click="followGuide($event, nextGuide.id)"><span>下一篇</span><b>{{ nextGuide.title }} →</b></a>
            </footer>
          </article>
        </Transition>
      </main>

      <aside id="outline" class="docs-outline" aria-label="本文目录" :role="panel === 'outline' ? 'dialog' : null" :aria-modal="panel === 'outline' || null">
        <div class="drawer-heading">
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 5h11M6 10h11M6 15h8M2.5 5H3M2.5 10H3M2.5 15H3" /></svg>
          本页内容
          <button type="button" aria-label="关闭本文目录" @click="closePanel">×</button>
        </div>
        <nav ref="outlineNav" aria-label="本页内容">
          <a
            v-for="item in outline"
            :key="item.id"
            :class="[`level-${item.level}`, { active: activeHeading === item.id }]"
            :aria-current="activeHeading === item.id ? 'location' : undefined"
            :href="`#${item.id}`"
            @click="closePanel"
          >{{ item.title }}</a>
        </nav>
        <div class="outline-help"><b>发现文档问题？</b><p>欢迎在 GitHub 提交 Issue 或直接完善 Markdown。</p><a href="https://github.com/wannanbigpig/go-layout-doc/issues" target="_blank" rel="noreferrer">提交反馈 →</a></div>
      </aside>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onServerPrefetch, onUnmounted, ref, watch } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import Prism from 'prismjs'
import 'prismjs/components/prism-go.js'
import 'prismjs/components/prism-bash.js'
import 'prismjs/components/prism-yaml.js'
import 'prismjs/components/prism-json.js'
import 'prismjs/components/prism-sql.js'
import ThemeToggle from './components/ThemeToggle.vue'
import { useSiteTheme } from './theme.js'
import { useGuideContent, guideFiles, guideHref, guidePath, resolveGuide } from './guide-content.js'
import { useGuideSearch, searchGuides } from './guide-search.js'

const props = defineProps({ initialGuide: Object })
const { theme, handleThemeToggle } = useSiteTheme()

// Vue 会重新赋值 v-html。此处让接管后的正文节点继续存在。
const vGuideHtml = {
  getSSRProps: ({ value }) => ({ innerHTML: value }),
  mounted(element, { value }) {
    if (element.innerHTML !== value) element.innerHTML = value
  },
  updated(element, { value, oldValue }) {
    if (value !== oldValue) element.innerHTML = value
  }
}

const repositoryBase = 'https://github.com/wannanbigpig/go-layout-doc/blob/master/docs'

// 教程元数据定义
const guides = [
  { id: 'overview', index: '01', category: '开始使用', group: '开始', title: '教程文档总览', shortTitle: '先了解项目与阅读路径', readingTime: 6, sourceUrl: `${repositoryBase}/README.md` },
  { id: 'permissions', index: '02', category: '权限与安全', group: '核心教程', title: '权限配置与代码接入', shortTitle: '接口、菜单、角色与按钮', readingTime: 18, sourceUrl: `${repositoryBase}/permissions.md` },
  { id: 'system-config', index: '03', category: '系统管理', group: '核心教程', title: '系统参数完整指南', shortTitle: '配置、读取、缓存与扩展', readingTime: 20, sourceUrl: `${repositoryBase}/system-config.md` },
  { id: 'sms-providers', index: '04', category: '二次开发', group: '扩展开发', title: '短信供应商扩展', shortTitle: 'Provider、场景路由与密钥保护', readingTime: 18, sourceUrl: `${repositoryBase}/sms-providers.md` },
  { id: 'storage-providers', index: '05', category: '二次开发', group: '扩展开发', title: '存储供应商扩展', shortTitle: 'Driver、能力接口与直传', readingTime: 20, sourceUrl: `${repositoryBase}/storage-providers.md` },
  { id: 'task-runtime', index: '06', category: '任务与稳定性', group: '运维与发布', title: '任务、Worker 与 Cron', shortTitle: '职责、同步、并发与幂等', readingTime: 16, sourceUrl: `${repositoryBase}/task-runtime.md` },
  { id: 'deployment-upgrades', index: '07', category: '部署升级', group: '运维与发布', title: '部署、升级与回滚', shortTitle: '版本顺序、密钥与生产检查', readingTime: 18, sourceUrl: `${repositoryBase}/deployment-upgrades.md` },
]

// 动态 import 避免全量 markdown 塞入初始 JS bundle
const guideContentLoaders = {
  overview: () => import('../docs/README.md?raw'),
  permissions: () => import('../docs/permissions.md?raw'),
  'system-config': () => import('../docs/system-config.md?raw'),
  'sms-providers': () => import('../docs/sms-providers.md?raw'),
  'storage-providers': () => import('../docs/storage-providers.md?raw'),
  'task-runtime': () => import('../docs/task-runtime.md?raw'),
  'deployment-upgrades': () => import('../docs/deployment-upgrades.md?raw'),
}

const searchQuery = ref('')
const { contents: searchContents, loading: searchLoading, error: searchError, load: loadSearchIndex, dispose: disposeSearch } = useGuideSearch(guideContentLoaders)
const searchResults = computed(() => searchGuides(guides, searchContents.value, searchQuery.value))
watch(searchQuery, (query) => {
  guideNav.value.scrollTop = 0
  if (query) void loadSearchIndex()
})
const currentGuideId = ref(props.initialGuide?.id || resolveGuide(window.location))
const readingProgress = ref(0)
const activeHeading = ref('')
const outline = ref(props.initialGuide?.outline || [])
const renderedContent = ref(props.initialGuide?.html || '')
const { loading: loadingContent, error: contentError, load: loadContent, dispose: disposeContent } = useGuideContent(guideContentLoaders, applyContent)

const header = ref(null)
const searchInput = ref(null)
const guideNav = ref(null)
const outlineNav = ref(null)
const panel = ref('')
let opener = null
let headings = []

const currentIndex = computed(() => Math.max(0, guides.findIndex((guide) => guide.id === currentGuideId.value)))
const currentGuide = computed(() => guides[currentIndex.value])
const previousGuide = computed(() => guides[currentIndex.value - 1])
const nextGuide = computed(() => guides[currentIndex.value + 1])
const filteredGroups = computed(() => {
  const matched = searchResults.value
  return ['开始', '核心教程', '扩展开发', '运维与发布'].map((name) => ({ name, guides: matched.filter((guide) => guide.group === name) })).filter((group) => group.guides.length)
})

// 统一的 Markdown 渲染管线：outline 收集与 HTML 锚点 ID 在编译时一对一生成，彻底杜绝正则错位
function compileMarkdown(markdown) {
  const currentOutline = []
  let sectionIndex = 0

  const renderer = new marked.Renderer()

  renderer.heading = ({ text, depth }) => {
    if (depth === 2 || depth === 3) {
      sectionIndex++
      const id = `section-${sectionIndex}`
      const cleanTitle = text.replace(/<[^>]+>/g, '').replace(/[`*_]/g, '').trim()
      currentOutline.push({ id, level: depth, title: cleanTitle })
      return `<h${depth} id="${id}">${text}<a class="heading-anchor" href="#${id}" aria-label="链接到本节">#</a></h${depth}>`
    }
    return `<h${depth}>${text}</h${depth}>`
  }

  renderer.code = ({ text, lang }) => {
    const rawLang = (lang || '').trim().toLowerCase()
    let highlightLang = ''
    if (rawLang === 'go' || rawLang === 'golang') highlightLang = 'go'
    else if (rawLang === 'sh' || rawLang === 'bash' || rawLang === 'shell' || rawLang === 'terminal') highlightLang = 'bash'
    else if (rawLang === 'yaml' || rawLang === 'yml') highlightLang = 'yaml'
    else if (rawLang === 'json') highlightLang = 'json'
    else if (rawLang === 'sql') highlightLang = 'sql'

    let codeHtml = ''
    if (highlightLang && Prism.languages[highlightLang]) {
      try {
        codeHtml = Prism.highlight(text, Prism.languages[highlightLang], highlightLang)
      } catch {
        codeHtml = escapeHtml(text)
      }
    } else {
      codeHtml = escapeHtml(text)
    }

    const badge = rawLang || 'code'
    return `<div class="doc-code" data-lang="${badge}"><div class="doc-code-header"><span class="code-badge">${badge}</span><button type="button" data-copy-code>复制</button></div><pre><code class="language-${highlightLang || 'text'}">${codeHtml}</code></pre></div>`
  }

  const rawHtml = marked.parse(markdown, { renderer, gfm: true })
  const sanitized = DOMPurify.sanitize(rawHtml, {
    ADD_ATTR: ['data-copy-code', 'data-lang', 'target', 'rel'],
    ADD_TAGS: ['button']
  })

  const template = document.createElement('template')
  template.innerHTML = sanitized
  for (const link of template.content.querySelectorAll('a[href]')) {
    link.setAttribute('href', guideHref(link.getAttribute('href'), guideFiles))
  }
  // 小屏把多列表格按行展开，沿用 Markdown 原表头标注各列。
  for (const table of template.content.querySelectorAll('table')) {
    const labels = Array.from(table.querySelectorAll('th'), (cell) => cell.textContent)
    if (labels.length < 3) continue
    for (const row of table.querySelectorAll('tbody tr')) {
      Array.from(row.cells).forEach((cell, index) => { cell.dataset.label = labels[index] })
    }
    table.classList.add('wide-table')
  }
  return { html: template.innerHTML, outline: currentOutline }
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

async function loadGuideContent(id) {
  headings = []
  activeHeading.value = ''
  outline.value = []
  renderedContent.value = ''
  await loadContent(id)
  await nextTick()
  if (currentGuideId.value === id) handleContentReady()
}

function applyContent(markdown) {
  const compiled = compileMarkdown(markdown)
  outline.value = compiled.outline
  renderedContent.value = compiled.html
}

function handleContentReady() {
  if (loadingContent.value || contentError.value) return
  headings = Array.from(document.querySelectorAll('.doc-content h2, .doc-content h3'))
  updateScrollState()
  scrollToHashTarget()
}

// 首次访问与跨文档搜索都要等正文挂载后再定位锚点。
function scrollToHashTarget() {
  const target = document.getElementById(window.location.hash.slice(1))
  if (target && target.closest('.doc-content')) {
    target.scrollIntoView({ block: 'start' })
    activeHeading.value = target.id
  }
}

// 只滚动目录自身，避免长文章的选中项反过来拖动正文。
function revealHeading() {
  const nav = outlineNav.value
  const link = nav?.querySelector('.active')
  if (!link || !nav.clientHeight) return
  const offset = link.offsetTop - nav.scrollTop
  if (offset < 0 || offset + link.offsetHeight > nav.clientHeight) {
    nav.scrollTop = link.offsetTop - nav.clientHeight / 3
  }
}

watch(activeHeading, revealHeading, { flush: 'post' })

async function showPanel(name, search = false) {
  if (!panel.value) opener = document.activeElement
  panel.value = name
  if (name === 'guides' && !search) searchQuery.value = ''
  await nextTick()
  const drawer = document.getElementById(name)
  const target = search ? searchInput.value : drawer.querySelector('.drawer-heading button')
  target?.focus({ preventScroll: true })
  if (name === 'outline') revealHeading()
}

function closePanel() {
  if (!panel.value) return
  panel.value = ''
  nextTick(() => opener?.focus({ preventScroll: true }))
}

function clearSearch() {
  searchQuery.value = ''
  searchInput.value.focus()
}

function snippetParts(snippet) {
  const start = snippet.toLowerCase().indexOf(searchQuery.value.toLowerCase())
  if (start < 0) return [snippet]
  const end = start + searchQuery.value.length
  return [snippet.slice(0, start), snippet.slice(start, end), snippet.slice(end)]
}

function openFirstResult(event) {
  if (event.isComposing || searchLoading.value || !searchQuery.value) return
  const first = searchResults.value[0]
  if (!first) return
  // 关闭抽屉会把焦点还给搜索按钮，避免同一次回车再次激活它。
  event.preventDefault()
  openGuide(first.id, first.hash)
}

function followGuide(event, id, hash = '') {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  openGuide(id, hash)
}

function openGuide(id, hash = '') {
  if (!guides.some((guide) => guide.id === id)) return
  closePanel()
  currentGuideId.value = id
  const url = new URL(window.location.href)
  url.pathname = guidePath(id)
  url.searchParams.delete('guide')
  url.hash = hash
  window.history.pushState({ guide: id }, '', url)
  document.title = `${currentGuide.value.title} · Gin Layout 文档`
  window.scrollTo({ top: 0, behavior: 'instant' })
  loadGuideContent(id)
}

async function handleContentClick(event) {
  // 1. 代码一键复制
  const copyButton = event.target.closest('[data-copy-code]')
  if (copyButton) {
    const codeEl = copyButton.closest('.doc-code')?.querySelector('pre code')
    const code = codeEl?.textContent || ''
    try {
      await navigator.clipboard.writeText(code)
      copyButton.textContent = '已复制'
      window.setTimeout(() => { copyButton.textContent = '复制' }, 1400)
    } catch {
      copyButton.textContent = '复制失败'
    }
    return
  }

  // 2. 内部链接智能拦截，防止相对 .md 引发 404
  const link = event.target.closest('a')
  if (!link) return
  const href = link.getAttribute('href') || ''

  if (href.startsWith('?guide=') || href.startsWith('/docs/')) {
    const target = new URL(link.href)
    followGuide(event, resolveGuide(target), target.hash)
  }
}

function updateScrollState() {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight
  readingProgress.value = scrollable > 0 ? Math.min(window.scrollY / scrollable, 1) : 0
  if (!headings.length) return
  // 对齐吸顶导航的下边界，快速跳转和向上滚动也能正确回到上一节。
  const cutoff = header.value.offsetHeight + 40
  const current = scrollable > 0 && window.scrollY >= scrollable - 1
    ? headings.at(-1)
    : headings.findLast((heading) => heading.getBoundingClientRect().top <= cutoff)
  activeHeading.value = (current || headings[0]).id
}

function handleShortcut(event) {
  if (event.key === 'Escape' && panel.value) {
    event.preventDefault()
    closePanel()
  }
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return
  event.preventDefault()
  if (searchInput.value.getClientRects().length) searchInput.value.focus()
  else showPanel('guides', true)
}

function handleResize() {
  if (panel.value && !header.value.querySelector('.docs-toolbar').offsetHeight) closePanel()
  updateScrollState()
}

function handleHistoryChange() {
  closePanel()
  const nextId = resolveGuide(window.location)
  if (nextId === currentGuideId.value) return
  currentGuideId.value = nextId
  document.title = `${currentGuide.value.title} · Gin Layout 文档`
  loadGuideContent(nextId)
}

onServerPrefetch(() => loadContent(currentGuideId.value))

onMounted(() => {
  // 旧查询链接先接管静态路径的正文，再打开请求的教程。
  const requested = resolveGuide(window.location)
  const needsNavigation = requested !== currentGuideId.value
  currentGuideId.value = requested
  document.title = `${currentGuide.value.title} · Gin Layout 文档`
  window.addEventListener('scroll', updateScrollState, { passive: true })
  window.addEventListener('keydown', handleShortcut)
  window.addEventListener('resize', handleResize)
  window.addEventListener('popstate', handleHistoryChange)
  if (needsNavigation || !renderedContent.value) loadGuideContent(requested)
  else handleContentReady()
})

onUnmounted(() => {
  disposeContent()
  disposeSearch()
  window.removeEventListener('scroll', updateScrollState)
  window.removeEventListener('keydown', handleShortcut)
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('popstate', handleHistoryChange)
})
</script>
