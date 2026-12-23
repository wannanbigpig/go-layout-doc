<template>
  <div class="site-shell">
    <header class="site-header">
      <div
        class="container nav-container"
        @keydown.esc="dismissMenu"
        @focusout="handleNavFocusOut"
      >
        <a class="brand" href="#top" aria-label="Gin Layout 首页" @click="closeMenu">
          <img class="brand-mark" :src="theme === 'dark' ? '/gin-layout-mark-dark.svg' : '/gin-layout-mark.svg'" alt="Gin Layout Logo" />
          <span>Gin Layout</span>
        </a>
        <nav id="main-nav" ref="mainNav" :class="['main-nav', { open: mobileMenuOpen }]" aria-label="主导航">
          <a v-for="item in navItems" :key="item.id" :href="`#${item.id}`" @click="closeMenu">{{ item.label }}</a>
          <a href="/docs/" @click="closeMenu">文档</a>
          <a href="/api/" @click="closeMenu">API 目录</a>
        </nav>
        <div class="header-actions">
          <ThemeToggle :theme="theme" @click="handleThemeToggle" />
          <a
            class="github-link"
            href="https://github.com/wannanbigpig/gin-layout"
            target="_blank"
            rel="noreferrer"
            :aria-label="githubStars === null ? 'GitHub 仓库' : `GitHub 仓库，${githubStars} 个 Star`"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.69c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.64-1.34-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02A9.6 9.6 0 0 1 12 6.8a9.6 9.6 0 0 1 2.5.34c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" /></svg>
            <span>GitHub</span>
            <span v-if="githubStars !== null" class="github-stars" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="m12 2.8 2.83 5.74 6.33.92-4.58 4.46 1.08 6.3L12 17.25l-5.66 2.97 1.08-6.3-4.58-4.46 6.33-.92L12 2.8Z" /></svg>
              <b>{{ formatGithubStars(githubStars) }}</b>
            </span>
          </a>
          <a class="button button-small button-primary" href="https://x-l-admin.wannanbigpig.com" target="_blank" rel="noreferrer">在线演示</a>
          <button ref="menuToggle" class="menu-toggle" type="button" :aria-expanded="mobileMenuOpen" aria-controls="main-nav" aria-label="切换导航" @click="toggleMenu"><span></span><span></span></button>
        </div>
      </div>
    </header>

    <main id="top" @click="closeMenu">
      <section class="hero">
        <div class="container hero-layout">
          <div class="hero-copy">
            <h1>Gin Layout<span>开源 Go 后台开发框架</span></h1>
            <p class="hero-lead">基于 Gin 和 Vue 3，内置权限、文件、任务和审计模块。<span>可直接使用配套管理端，也可单独接入后端 API。</span></p>
            <div class="hero-actions">
              <a class="button button-primary" href="#quickstart">
                快速开始
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14m-6-6 6 6-6 6" /></svg>
              </a>
              <a class="button button-secondary" href="/docs/">
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 5C7 3 5 3 2 3v13c3 0 5 0 8 2 3-2 5-2 8-2V3c-3 0-5 0-8 2v13" /></svg>
                阅读文档
              </a>
            </div>
            <div class="hero-meta">
              <span>MIT License</span>
              <span>Go {{ minimumGoVersion }}+</span>
              <a href="/api/">{{ endpointCount }} 个接口 ↗</a>
            </div>
          </div>
          <a class="hero-diagram" href="#architecture" aria-label="查看 service、worker 和 cron 的运行架构">
            <ProcessStack />
          </a>
        </div>
      </section>

      <section id="features" class="capabilities-section" aria-label="核心能力">
        <div class="container capability-grid">
          <article v-for="item in capabilities" :key="item.title" class="capability-card">
            <svg viewBox="0 0 28 28" aria-hidden="true"><path :d="item.icon" /></svg>
            <h2>{{ item.title }}</h2>
            <p>{{ item.description }}</p>
          </article>
        </div>
      </section>

      <section id="preview" class="section product-section">
        <div class="container">
          <div class="section-head">
            <div>
              <h2>管理端预览</h2>
              <p>在 X-L-Admin 中查看工作台、权限配置和操作记录。</p>
            </div>
            <div class="frontend-actions">
              <a href="https://github.com/wannanbigpig/go-admin-ui" target="_blank" rel="noreferrer">前端 GitHub ↗</a>
              <a class="button button-secondary" href="https://x-l-admin.wannanbigpig.com/" target="_blank" rel="noreferrer">在线演示 ↗</a>
            </div>
          </div>
          <div class="showcase-layout">
            <figure class="product-showcase">
              <figcaption>
                <span aria-live="polite">X-L-Admin / {{ activePreviewSlide.label }}</span>
                <a :href="activePreviewSlide.image" target="_blank" rel="noreferrer">查看原图 ↗</a>
              </figcaption>
              <img ref="showcaseImage" :key="activePreviewSlide.id" :src="activePreviewSlide.image" :alt="activePreviewSlide.alt" loading="lazy" decoding="async" />
            </figure>
            <div class="preview-grid" aria-label="管理端界面预览">
              <button
                v-for="(slide, index) in previewCards"
                :key="index"
                class="preview-card"
                type="button"
                :aria-label="`将${slide.title}展开到主视图`"
                @click="selectPreview(index)"
              >
                <img :ref="(element) => setPreviewImageRef(element, index)" :src="slide.image" alt="" loading="lazy" decoding="async" />
                <span><strong>{{ slide.title }}</strong>{{ slide.description }}</span>
              </button>
            </div>
          </div>
          <div class="frontend-project">
            <h3>X-L-Admin-Vue3</h3>
            <p>后端菜单驱动动态路由，支持按钮权限、登录续期、国际化和主题切换。通过 WebSocket 接收实时通知与导出进度。</p>
            <p class="frontend-tags">Vue 3.5 · TypeScript 6 · Vite 8 · Element Plus 2.14 · Pinia 4</p>
          </div>
        </div>
      </section>

      <section id="architecture" class="section architecture-section">
        <div class="container">
          <div class="backend-architecture">
            <div class="section-head">
              <div>
                <h2>后端架构</h2>
                <p>HTTP 服务、异步消费和定时调度可独立运行。选择进程，查看它的执行流程。</p>
              </div>
              <div class="process-legend" role="group" aria-label="后端进程图例">
                <button
                  type="button"
                  :class="['legend-filter-btn', { active: activeProcessLegend === 'service' }]"
                  :aria-pressed="activeProcessLegend === 'service'"
                  @click="toggleProcessLegend('service')"
                >
                  <i class="legend-service"></i>service · HTTP API
                </button>
                <button
                  type="button"
                  :class="['legend-filter-btn', { active: activeProcessLegend === 'worker' }]"
                  :aria-pressed="activeProcessLegend === 'worker'"
                  @click="toggleProcessLegend('worker')"
                >
                  <i class="legend-worker"></i>worker · 异步消费
                </button>
                <button
                  type="button"
                  :class="['legend-filter-btn', { active: activeProcessLegend === 'cron' }]"
                  :aria-pressed="activeProcessLegend === 'cron'"
                  @click="toggleProcessLegend('cron')"
                >
                  <i class="legend-cron"></i>cron · 定时调度
                </button>
              </div>
            </div>
            <div class="architecture-canvas">
              <section class="contract-plane" aria-label="路由契约平面">
                <div class="architecture-index"><b>01</b><span>路由契约</span></div>
                <div class="contract-source"><small>DECLARATION</small><strong>AdminRouteTree()</strong><code>path · method · security · metadata</code></div>
                <span class="architecture-connector" aria-hidden="true">→</span>
                <div class="contract-compiler"><small>COMPILE</small><strong>Catalog</strong><code>CompileRouteTree()</code></div>
                <span class="architecture-connector" aria-hidden="true">→</span>
                <div class="contract-outputs"><div><b>RUNTIME</b><span>Gin Router</span></div><div><b>ACCESS</b><span>API / 权限同步</span></div><div><b>SPEC</b><span>OpenAPI</span></div><div><b>VERIFY</b><span>契约测试</span></div></div>
              </section>

              <section class="runtime-plane" aria-label="运行时进程">
                <div class="architecture-index"><b>02</b><span>进程分工</span></div>
                <article :class="['runtime-process', 'service-process', { 'is-focused': activeProcessLegend === 'service', 'is-dimmed': activeProcessLegend && activeProcessLegend !== 'service' }]">
                  <header><div><i class="legend-service"></i><small>SERVICE PROCESS</small></div><strong>HTTP 请求主链路</strong><span>同步响应 · 端口 9001</span></header>
                  <div class="service-flow">
                    <div><b>01</b><small>ENTRY</small><strong>Gin Router</strong><span>Catalog 注册路由</span></div>
                    <div><b>02</b><small>GUARD</small><strong>Middleware</strong><span>限流 · JWT · RBAC · 日志</span></div>
                    <div><b>03</b><small>INPUT</small><strong>Controller + Validator</strong><span>绑定、校验与调用</span></div>
                    <div><b>04</b><small>DOMAIN</small><strong>Service</strong><span>业务规则与事务</span></div>
                    <div><b>05</b><small>DATA</small><strong>Model / GORM</strong><span>MySQL 数据访问</span></div>
                    <div><b>06</b><small>OUTPUT</small><strong>Resources + Response</strong><span>code · data · request_id</span></div>
                  </div>
                  <div class="service-integrations"><span>Redis 缓存 / 权限版本</span><span>Local / Aliyun OSS</span><span>Asynq Producer</span><span>Pub/Sub · WebSocket</span></div>
                </article>

                <div class="background-processes">
                  <article :class="['runtime-process', 'worker-process', { 'is-focused': activeProcessLegend === 'worker', 'is-dimmed': activeProcessLegend && activeProcessLegend !== 'worker' }]">
                    <header><div><i class="legend-worker"></i><small>WORKER PROCESS</small></div><strong>Asynq 异步消费</strong><span>独立扩缩容</span></header>
                    <div class="compact-flow"><div><small>QUEUE</small><strong>Redis / Asynq</strong><span>service 投递任务</span></div><b>→</b><div><small>REGISTRY</small><strong>Job Registry</strong><span>任务类型与处理器</span></div><b>→</b><div><small>EXECUTE</small><strong>Handler</strong><span>重试 · 留存 · 运行记录</span></div></div>
                  </article>
                  <article :class="['runtime-process', 'cron-process', { 'is-focused': activeProcessLegend === 'cron', 'is-dimmed': activeProcessLegend && activeProcessLegend !== 'cron' }]">
                    <header><div><i class="legend-cron"></i><small>CRON PROCESS</small></div><strong>动态定时调度</strong><span>默认直接执行</span></header>
                    <div class="cron-sources"><span>MySQL · task_definitions</span><span>Redis Pub/Sub · 配置刷新</span></div>
                    <div class="compact-flow"><div><small>SCHEDULE</small><strong>robfig/cron</strong><span>秒级表达式 · 防重叠</span></div><b>→</b><div><small>EXECUTE</small><strong>ExecuteHandler</strong><span>直接调用注册处理器</span></div><b>→</b><div><small>STATE</small><strong>MySQL</strong><span>运行记录与调度状态</span></div></div>
                  </article>
                </div>
              </section>

              <section class="infrastructure-plane" aria-label="共享基础设施">
                <div class="architecture-index"><b>03</b><span>共享存储</span></div>
                <div class="infrastructure-items"><div><small>RELATIONAL DATA</small><strong>MySQL</strong><span>业务、权限、任务与审计</span></div><div><small>CACHE / QUEUE / BUS</small><strong>Redis</strong><span>缓存、Asynq、Pub/Sub</span></div><div><small>OBJECT STORAGE</small><strong>Local / Aliyun OSS</strong><span>直传、分片与文件对象</span></div></div>
              </section>
            </div>
          </div>
          <p class="stack-list">Gin · GORM · Casbin · JWT · OpenAPI · MySQL · Redis · Asynq · Docker</p>
        </div>
      </section>

      <section id="quickstart" class="section quickstart-section">
        <div class="container quickstart-layout">
          <div class="quickstart-intro">
            <h2>快速开始</h2>
            <p>按顺序完成本地部署并登录管理端。</p>
            <div class="requirements"><span>Go <b>≥ {{ minimumGoVersion }}</b></span><span>MySQL <b>≥ 8.0</b></span><span>Redis <b>≥ 6.2</b> <small>可选</small></span></div>
          </div>
          <div class="setup-panel">
            <div class="setup-tabs" role="group" aria-label="快速开始步骤">
              <button v-for="(stage, index) in setupStages" :key="stage.id" :class="{ active: activeSetup === index }" type="button" :aria-pressed="activeSetup === index" @click="activeSetup = index"><span>0{{ index + 1 }}</span>{{ stage.label }}</button>
            </div>
            <Transition name="panel-fade" mode="out-in">
              <div :key="currentSetup.id" class="setup-body">
                <div class="setup-copy"><span>STEP 0{{ activeSetup + 1 }}</span><h3>{{ currentSetup.title }}</h3><p>{{ currentSetup.description }}</p><ul><li v-for="note in currentSetup.notes" :key="note">{{ note }}</li></ul></div>
                <div class="code-card"><div class="code-card-head"><span>terminal</span><button type="button" @click="copyText(currentSetup.code, `setup-${activeSetup}`)">{{ copiedKey === `setup-${activeSetup}` ? '已复制' : '复制' }}</button></div><pre><code>{{ currentSetup.code }}</code></pre></div>
              </div>
            </Transition>
          </div>
        </div>
      </section>

      <section id="tutorial" class="section tutorial-section">
        <div class="container">
          <div class="section-head">
            <h2>开发教程</h2>
            <a href="/docs/">查看全部文档 →</a>
          </div>
          <div class="tutorial-workbench">
            <div class="tutorial-nav" role="group" aria-label="教程章节">
              <button v-for="(item, index) in tutorials" :key="item.id" :class="{ active: activeTutorial === index }" type="button" :aria-pressed="activeTutorial === index" @click="activeTutorial = index"><span>0{{ index + 1 }}</span><div><b>{{ item.title }}</b><small>{{ item.subtitle }}</small></div><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h11M10 5l4 4-4 4" /></svg></button>
            </div>
            <Transition name="panel-fade" mode="out-in">
              <article :key="currentTutorial.id" class="tutorial-content">
                <div class="tutorial-meta"><span>CHAPTER 0{{ activeTutorial + 1 }}</span><span>{{ currentTutorial.duration }}</span></div>
                <h3>{{ currentTutorial.heading }}</h3><p class="tutorial-summary">{{ currentTutorial.summary }}</p>
                <div class="tutorial-points"><div v-for="(point, index) in currentTutorial.points" :key="point.title"><span>{{ index + 1 }}</span><p><b>{{ point.title }}</b>{{ point.text }}</p></div></div>
                <div class="tutorial-code"><div><span>{{ currentTutorial.file }}</span><button type="button" @click="copyText(currentTutorial.code, `tutorial-${activeTutorial}`)">{{ copiedKey === `tutorial-${activeTutorial}` ? '已复制' : '复制' }}</button></div><pre><code>{{ currentTutorial.code }}</code></pre></div>
              </article>
            </Transition>
          </div>
        </div>
      </section>

      <section id="api" class="section api-section">
        <div class="container">
          <div class="section-head">
            <div>
              <h2>API 调用约定</h2>
              <p>本地服务地址 <code>http://127.0.0.1:9001</code></p>
            </div>
            <a class="button button-primary" href="/api/">浏览 {{ groupCount }} 个分组的 {{ endpointCount }} 个接口 →</a>
          </div>
          <div class="api-conventions">
            <article class="convention-card auth-convention">
              <div class="convention-title"><span>01</span><div><h3>Token 与凭证</h3><p>普通登录态和权限接口共用 Bearer Token。</p></div></div>
              <div class="convention-code"><code>Authorization: Bearer &lt;access_token&gt;</code><button type="button" @click="copyText(authHeaderExample, 'auth-header')">{{ copiedKey === 'auth-header' ? '已复制' : '复制' }}</button></div>
              <ul class="convention-list">
                <li><b>公开</b><span>无需凭证。</span></li>
                <li><b>Access Token</b><span>只校验登录身份。</span></li>
                <li><b>接口权限</b><span>校验身份后继续执行 Casbin 权限判定。</span></li>
                <li><b>Refresh Cookie</b><span>浏览器携带 HttpOnly <code>refresh_token</code>，并发送 <code>X-Requested-With: XMLHttpRequest</code>。</span></li>
                <li><b>WebSocket Ticket</b><span>先申请一次性 ticket，再通过 Query 参数建立连接。</span></li>
              </ul>
            </article>
            <article class="convention-card response-convention">
              <div class="convention-title"><span>02</span><div><h3>统一响应</h3><p><code>code=0</code> 表示业务成功，同时 HTTP 状态为 200。</p></div></div>
              <div class="convention-json"><div><span>SUCCESS</span><button type="button" @click="copyText(commonSuccessExample, 'common-response')">{{ copiedKey === 'common-response' ? '已复制' : '复制' }}</button></div><pre><code>{{ commonSuccessExample }}</code></pre></div>
              <p class="convention-note"><code>data</code> 是业务数据；无返回数据时为 <code>{}</code>。数组或标量会包装为 <code>data.result</code>，<code>request_id</code> 用于日志追踪。</p>
            </article>
            <article class="convention-card status-convention">
              <div class="convention-title"><span>03</span><div><h3>分页与错误</h3><p>列表分页字段统一位于 <code>data</code> 内。</p></div></div>
              <div class="pagination-contract"><code>total</code><code>per_page</code><code>current_page</code><code>last_page</code><code>data[]</code></div>
              <div class="status-list">
                <div><b>400</b><span>参数错误或业务冲突</span></div>
                <div><b>401</b><span>未登录、Token 失效或登录凭证错误</span></div>
                <div><b>403</b><span>已登录但没有接口权限</span></div>
                <div><b>404</b><span>资源不存在</span></div>
                <div><b>500 / 503</b><span>服务内部错误或依赖未就绪</span></div>
              </div>
              <p class="convention-note">失败时 <code>code != 0</code>，不要只判断 HTTP 200；前端应同时读取 HTTP 状态、<code>code</code> 和 <code>msg</code>。</p>
            </article>
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="container footer-layout">
        <a class="brand" href="#top">
          <img class="brand-mark" :src="theme === 'dark' ? '/gin-layout-mark-dark.svg' : '/gin-layout-mark.svg'" alt="" />
          <span>Gin Layout</span>
        </a>
        <div class="footer-links">
          <a href="/docs/">文档</a><a href="/api/">API 目录</a>
          <a href="#preview">产品预览</a><a href="#quickstart">快速开始</a>
          <a href="https://github.com/wannanbigpig/gin-layout" target="_blank" rel="noreferrer">后端仓库</a>
          <a href="https://github.com/wannanbigpig/go-admin-ui" target="_blank" rel="noreferrer">前端仓库</a>
        </div>
        <small data-allow-mismatch="text">© {{ currentYear }} Gin Layout · MIT License</small>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import ProcessStack from './components/ProcessStack.vue'
import ThemeToggle from './components/ThemeToggle.vue'
import { useSiteTheme } from './theme.js'

const endpointCount = __API_ENDPOINT_COUNT__
const groupCount = __API_GROUP_COUNT__

const { theme, handleThemeToggle } = useSiteTheme()

const currentYear = new Date().getFullYear()
const mobileMenuOpen = ref(false)
const mainNav = ref(null)
const menuToggle = ref(null)
const githubStars = ref(null)
const showcaseImage = ref(null)
const previewImageElements = ref([])
const activePreviewId = ref('workspace')
const previewCardIds = ref(['permissions', 'audit', 'api-catalog'])
const previewTargetIndex = ref(-1)
const activeProcessLegend = ref('')
const activeSetup = ref(0)
const activeTutorial = ref(0)
const copiedKey = ref('')
const authHeaderExample = 'Authorization: Bearer <access_token>'
const commonSuccessExample = `{
  "code": 0,
  "msg": "OK",
  "data": {},
  "cost": "2.31ms",
  "request_id": "7d9d6d0e-51a3-4b80-a3b2-6ec759f5cd30"
}`
let copyTimer
let githubStarsController

function toggleProcessLegend(processName) {
  if (activeProcessLegend.value === processName) {
    activeProcessLegend.value = ''
  } else {
    activeProcessLegend.value = processName
  }
}

function formatGithubStars(value) {
  if (value < 1000) return String(value)
  return `${(value / 1000).toFixed(value < 10000 ? 1 : 0)}k`
}

async function loadGithubStars() {
  githubStarsController = new AbortController()
  const timeoutId = window.setTimeout(() => githubStarsController.abort(), 5000)

  try {
    const response = await fetch('https://api.github.com/repos/wannanbigpig/gin-layout', {
      headers: { Accept: 'application/vnd.github+json' },
      signal: githubStarsController.signal,
    })
    if (!response.ok) return

    const repository = await response.json()
    if (Number.isInteger(repository.stargazers_count)) {
      githubStars.value = repository.stargazers_count
    }
  } catch {
    // GitHub 不可用时隐藏星标数，不影响导航与页面其余内容。
  } finally {
    window.clearTimeout(timeoutId)
    githubStarsController = undefined
  }
}

const navItems = [
  { id: 'features', label: '核心能力' },
  { id: 'preview', label: '产品预览' },
  { id: 'architecture', label: '后端架构' },
  { id: 'quickstart', label: '快速开始' }
]

const capabilities = [
  { title: '身份与权限', description: 'JWT 管理登录会话，Casbin 校验接口权限，菜单和按钮按角色展示。', icon: 'M14 3 4 7v7q0 7 10 11 10-4 10-11V7ZM10 14l3 3 5-6' },
  { title: '声明式路由', description: '路由、认证策略、API 元数据与测试契约从同一个 Catalog 生成。', icon: 'M11 3h6v6h-6zM3 19h7v6H3zM18 19h7v6h-7zM14 9v5M6.5 19v-5h15v5' },
  { title: '文件与存储', description: '覆盖本地上传、直传、分片、目录、回收站和可切换对象存储配置。', icon: 'M4 9h8l2 3h10v11H4zM7 9V5h7l3 4' },
  { title: '任务与审计', description: '独立调度定时任务、消费异步队列，保留请求日志与任务记录。', icon: 'M14 3a11 11 0 1 0 0 22 11 11 0 1 0 0-22M14 8v7l5 3' }
]

const previewSlides = [
  { id: 'permissions', image: '/screenshots/x-l-admin-super-admin-users.jpg', alt: '超级管理员用户与权限管理截图', label: '权限与组织管理', title: '动态菜单与权限', description: '为管理员分配角色、菜单和接口权限。' },
  { id: 'workspace', image: '/screenshots/x-l-admin-super-admin-home.jpg', alt: '超级管理员工作台截图', label: '超级管理员工作台', title: '角色化工作台', description: '按当前用户权限展示快捷入口与运营数据。' },
  { id: 'audit', image: '/screenshots/x-l-admin-super-admin-logs.jpg', alt: '超级管理员请求日志截图', label: '请求日志与风险标记', title: '审计与风险标记', description: '核对操作记录、风险级别与数据变更。' },
  { id: 'api-catalog', image: '/screenshots/x-l-admin-super-admin-api-list.png', alt: '超级管理员接口权限列表截图，展示筛选、鉴权模式与操作列', label: '接口权限目录', title: '接口权限目录', description: '按路径筛选接口，核对鉴权方式与权限。' }
]
const previewSlideMap = new Map(previewSlides.map((slide) => [slide.id, slide]))

const minimumGoVersion = '1.27.5'
const setupStages = [
  { id: 'clone', label: '获取代码', title: '克隆仓库并安装依赖', description: '先确认本地 Go 版本满足 go.mod，再下载项目依赖。', notes: [`最低 Go ${minimumGoVersion}，低版本自动下载工具链需要联网，离线环境请预先安装`, '命令应在项目根目录执行'], code: `git clone https://github.com/wannanbigpig/gin-layout.git
cd gin-layout
go mod download
go mod verify` },
  { id: 'config', label: '准备配置', title: '创建本地配置', description: '启动本地依赖后复制配置，启用 MySQL 并填写连接信息；为 JWT 与业务凭据分别生成独立密钥。', notes: ['示例默认 mysql.enable=false，必须改为 true', '密钥请安全保存，各终端加载同一组值，不要每次重启重新生成'], code: `make dev-up
cp config/config.yaml.example ./config.yaml

# 编辑 config.yaml，以下值对应 make dev-up 的开发数据库
# mysql.enable: true
# mysql.host: 127.0.0.1 / mysql.port: 3306
# mysql.database: gin_layout
# mysql.username: gin_layout / mysql.password: gin_layout123
# 示例已通过环境变量引用以下两把密钥
export JWT_SECRET_KEY="$(openssl rand -base64 32)"
export CREDENTIAL_ENCRYPTION_KEY="$(openssl rand -base64 32)"` },
  { id: 'migrate', label: '初始化数据', title: '迁移并同步接口权限', description: '迁移创建结构与默认基础数据；首次安装还必须同步 API 目录和菜单/API 绑定，才能配置普通角色权限。', notes: ['默认管理员：super_admin / 123456，仅用于本地初始化', '首次登录后请立即修改密码'], code: `go run main.go -c ./config.yaml command migrate check
go run main.go -c ./config.yaml command migrate up
go run main.go -c ./config.yaml command api-route -y` },
  { id: 'run', label: '启动验证', title: '启动 service 并检查就绪状态', description: 'service 提供 HTTP API；启用队列时，在另一个加载了相同密钥的终端启动 worker。', notes: ['/ping 只验证进程存活', '/health/readiness 应为 HTTP 200、ready=true，且 dependencies.mysql.ready=true；已启用的 Redis/队列也需就绪'], code: `GO_ENV=development go run main.go -c ./config.yaml service

# 新终端：queue.enable=true 时启动
GO_ENV=development go run main.go -c ./config.yaml worker

curl http://127.0.0.1:9001/ping
curl http://127.0.0.1:9001/health/readiness` },
  {
    id: 'admin',
    label: '启动管理端',
    title: '连接本地后端并打开管理端',
    description: '保持 service 运行，在新终端安装配套管理端。默认开发配置通过同源代理连接本机 9001 端口，不启用 Mock。',
    notes: [
      'Node.js ^22.22.2、^24.15.0 或 ≥26.0.0；使用 packageManager 固定的 pnpm 12.10.0',
      '打开 http://127.0.0.1:3000；后端地址变化时修改 .env.development 的 VITE_PROXY_TARGET'
    ],
    code: `# 在 gin-layout 的同级目录执行
git clone https://github.com/wannanbigpig/go-admin-ui.git
cd go-admin-ui
# Node.js 25 起不附带 Corepack，首次使用时安装
command -v corepack >/dev/null || npm install -g corepack
corepack pnpm install --frozen-lockfile
corepack pnpm run dev`
  },
  { id: 'acceptance', label: '登录验收', title: '完成一次保存与刷新回读', description: '使用本地初始化账号登录，进入个人资料修改昵称并保存，刷新后确认修改仍在。完成这一步才说明页面、登录态和业务接口连通。', notes: ['本地初始化账号 super_admin / 123456；首次登录后立即修改密码', '验证码不显示或接口失败时，按文档排查代理、依赖就绪和权限同步'], code: `# 浏览器访问
http://127.0.0.1:3000

# 登录 → 个人中心 → 编辑资料 → 提交
# 刷新页面，确认昵称与保存值一致
# 浏览器 Network：业务请求返回 code=0` }
]

const tutorials = [
  { id: 'request', title: '新增业务接口', subtitle: '从 route 到 response', duration: '约 8 分钟', heading: '沿着既有分层，新增一个可授权的接口', summary: '先定义输入和业务规则，再把 handler 挂到声明式路由树。不要让 controller 直接承担查询与事务。', points: [{ title: '定义契约', text: '在 form 与 resources 中明确输入输出。' }, { title: '实现业务', text: 'service 组织规则，model 负责数据访问。' }, { title: '声明路由', text: '在对应 RouteGroupDef 中注册，并继承安全策略。' }], file: 'internal/routers/admin_router.go', code: `func productGroup(deps *ControllerDeps) RouteGroupDef {
  return RouteGroupDef{
    Prefix: "product",
    GroupCode: "product",
    Routes: []RouteDef{
      GET("list", "产品列表", deps.Product.List),
      POST("create", "新增产品", deps.Product.Create),
    },
  }
}` },
  { id: 'auth', title: '理解认证权限', subtitle: '五类安全策略', duration: '约 6 分钟', heading: '先区分“已登录”和“有权访问”', summary: 'Access Token 只确认身份；AccessTokenPermission 还会进入 Casbin 判定。Refresh Cookie 与 WebSocket ticket 则有各自凭证边界。', points: [{ title: '公开接口', text: '登录、验证码与公开文件不要求会话。' }, { title: '登录接口', text: '个人资料、个人工作台只要求有效登录。' }, { title: '权限接口', text: '后台管理写操作需要接口权限。' }], file: 'internal/routers/catalog.go', code: `const (
  SecurityInherit SecurityPolicy = iota
  SecurityPublic
  SecurityRefreshCookie
  SecurityWebSocketTicket
  SecurityAccessToken
  SecurityAccessTokenPermission
)` },
  { id: 'task', title: '接入异步任务', subtitle: 'worker 与 cron', duration: '约 10 分钟', heading: '把耗时工作交给独立进程', summary: 'service 负责 API，worker 消费 Asynq，cron 只负责按时间触发。一个周期任务只保留一个调度入口。', points: [{ title: '定义任务', text: '声明 payload、队列和处理器。' }, { title: '配置队列', text: '确保 queue.queues 包含目标队列。' }, { title: '同步定义', text: '内置任务更新后执行 sync-definitions。' }], file: 'terminal', code: `# 启动消费进程
GO_ENV=development go run main.go -c ./config.yaml worker

# 同步内置任务定义
go run main.go -c ./config.yaml command task sync-definitions

# 启动定时调度
GO_ENV=development go run main.go -c ./config.yaml cron` },
  { id: 'verify', title: '验证与交付', subtitle: '测试、同步、构建', duration: '约 5 分钟', heading: '把静态检查与真实环境验证分开', summary: '代码测试通过不等于目标环境已同步。路由契约变化后，还要在获授权环境更新 API 表与权限缓存。', points: [{ title: '代码验证', text: '运行相关测试，跨模块变更运行全量测试。' }, { title: '迁移校验', text: '检查命名、版本与 up/down 配对。' }, { title: '环境同步', text: '只在明确目标环境执行写入命令。' }], file: 'terminal', code: `gofmt -w <changed-go-files>
go test ./...
go vet ./...
go run main.go -c ./config.yaml command migrate check

# 路由契约变化时，在目标环境执行
go run main.go -c ./config.yaml command api-route -y` }
]

const currentSetup = computed(() => setupStages[activeSetup.value])
const currentTutorial = computed(() => tutorials[activeTutorial.value])
const activePreviewSlide = computed(() => previewSlideMap.get(activePreviewId.value))
const previewCards = computed(() => previewCardIds.value.map((id) => previewSlideMap.get(id)))

function closeMenu() { mobileMenuOpen.value = false }

function dismissMenu() {
  if (!mobileMenuOpen.value) return
  closeMenu()
  menuToggle.value.focus()
}

function handleNavFocusOut(event) {
  // WebKit 点按链接时会先失焦且没有下一个焦点，等链接自身处理点击。
  if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeMenu()
}

async function toggleMenu() {
  mobileMenuOpen.value = !mobileMenuOpen.value
  if (mobileMenuOpen.value) {
    await nextTick()
    mainNav.value.querySelector('a').focus()
  }
}

function setPreviewImageRef(element, index) {
  previewImageElements.value[index] = element
}

// 现代 View Transitions API 优先，消除 1.2s 漫长等待与图像拉伸变形
async function selectPreview(index) {
  if (previewTargetIndex.value !== -1) return
  const incomingId = previewCardIds.value[index]
  const outgoingId = activePreviewId.value

  previewTargetIndex.value = index

  const commitSwap = () => {
    activePreviewId.value = incomingId
    const nextCards = [...previewCardIds.value]
    nextCards[index] = outgoingId
    previewCardIds.value = nextCards
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const topImage = showcaseImage.value
  const cardImage = previewImageElements.value[index]

  if (reduceMotion || !topImage || !cardImage) {
    commitSwap()
    await nextTick()
    previewTargetIndex.value = -1
    return
  }

  // 1. 原生 View Transition 支持（Chrome/Safari/Edge/Firefox 新版）
  if (typeof document.startViewTransition === 'function') {
    topImage.style.viewTransitionName = 'showcase-hero'
    cardImage.style.viewTransitionName = 'showcase-card'

    const transition = document.startViewTransition(() => {
      commitSwap()
    })

    try {
      await transition.finished
    } catch {
      // 忽略动画中断
    } finally {
      topImage.style.viewTransitionName = ''
      cardImage.style.viewTransitionName = ''
      previewTargetIndex.value = -1
    }
    return
  }

  // 2. 降级优雅过渡：双向轻量并行淡入缩放（300ms）
  const topAnim = topImage.animate(
    [
      { opacity: 0.3, transform: 'scale(0.97)' },
      { opacity: 1, transform: 'scale(1)' }
    ],
    { duration: 300, easing: 'cubic-bezier(0.2, 0.8, 0.25, 1)' }
  )

  commitSwap()
  await nextTick()

  try {
    await topAnim.finished
  } finally {
    previewTargetIndex.value = -1
  }
}

async function copyText(value, key) {
  try {
    await navigator.clipboard.writeText(value)
    copiedKey.value = key
    window.clearTimeout(copyTimer)
    copyTimer = window.setTimeout(() => (copiedKey.value = ''), 1600)
  } catch { copiedKey.value = '' }
}

onMounted(loadGithubStars)

onUnmounted(() => {
  githubStarsController?.abort()
  window.clearTimeout(copyTimer)
})
</script>
