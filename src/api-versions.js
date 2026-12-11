import { computed, ref } from 'vue'
import currentSource from './data/api-source.json' with { type: 'json' }
import currentDocumentation from './data/api-documentation.json' with { type: 'json' }
import { createReleaseClient, releaseCacheTTL } from './release-client.js'

export function useAPIVersions({ client, location = window.location, history = window.history } = {}) {
  if (!client) {
    let storage = null
    try {
      storage = window.localStorage
    } catch {
      // 禁用浏览器缓存时，仍可查询发布版本。
    }
    client = createReleaseClient({ storage, locks: window.navigator.locks })
  }
  const params = new URL(location.href).searchParams
  const selected = ref(params.get('apiVersion') || 'current')
  const unavailableSnapshot = '该站点内置快照已不可用'
  const missingSnapshot = ref(selected.value === 'current' && !matchesSnapshot(params.get('snapshot')))
  const useBundled = selected.value === 'current' && !missingSnapshot.value
  const source = ref(useBundled ? currentSource : null)
  const documentation = ref(useBundled ? currentDocumentation : null)
  const versions = ref([])
  const loading = ref(false)
  const error = ref(missingSnapshot.value ? unavailableSnapshot : '')
  const discoveryError = ref('')
  const frontendStatus = ref('')
  let frontendList = Promise.resolve({ entries: [] })
  let matchedTags = ''
  let generation = 0
  let discoveryGeneration = 0
  let manualRefresh = null
  let disposed = false
  let refreshPending = false
  let followLatest = !params.has('apiVersion') && !params.has('snapshot')
  const view = ref(params.get('view') || '')
  const validViews = ['openapi', 'errors', 'upgrade', 'versions']
  if (!validViews.includes(view.value)) view.value = ''

  function matchesSnapshot(snapshot) {
    return snapshot === null || snapshot === currentSource.snapshot
  }

  function setVersionParams(url) {
    url.searchParams.set('apiVersion', selected.value)
    if (selected.value === 'current') url.searchParams.set('snapshot', currentSource.snapshot)
    else url.searchParams.delete('snapshot')
  }

  function referenceHref(name) {
    const url = new URL(location.href)
    setVersionParams(url)
    if (source.value?.frontend?.state === 'tagged') url.searchParams.set('adminVersion', source.value.frontend.tag)
    if (validViews.includes(name)) url.searchParams.set('view', name)
    else url.searchParams.delete('view')
    return url.pathname + url.search
  }

  function updateURL(replace = false, requestedAdmin = '') {
    const url = new URL(location.href)
    setVersionParams(url)
    if (source.value?.frontend?.state === 'tagged') url.searchParams.set('adminVersion', source.value.frontend.tag)
    else if (requestedAdmin) url.searchParams.set('adminVersion', requestedAdmin)
    else url.searchParams.delete('adminVersion')
    if (view.value) url.searchParams.set('view', view.value)
    else url.searchParams.delete('view')
    history[replace ? 'replaceState' : 'pushState']({}, '', url)
  }

  async function matchFrontend(tag, adminTag, request, list, update) {
    const active = () => !disposed && request === generation && selected.value === tag
    const { entries, message } = await list
    if (!active()) return
    try {
      if (message) throw new Error(message)
      const frontend = await client.compatibleFrontend(source.value.backendVersion, documentation.value.compatibleFrontend, entries, adminTag)
      if (!active()) return
      source.value = { ...source.value, frontend: frontend?.source || null,
        compatibility: { frontend: documentation.value.compatibleFrontend, ...(frontend && { backend: frontend.compatibleBackend }) } }
      frontendStatus.value = ''
      matchedTags = entries.map((entry) => entry.tag).join(',')
      if (update) updateURL(true, adminTag)
    } catch (cause) {
      if (active()) frontendStatus.value = `管理后台版本暂未核实：${cause.message}`
    }
  }

  async function select(tag, { adminTag = '', snapshot = null, replace = false, update = true, automatic = false, list = frontendList } = {}) {
    const request = ++generation
    if (!automatic) {
      selected.value = tag
      source.value = null
      documentation.value = null
    }
    missingSnapshot.value = tag === 'current' && !matchesSnapshot(snapshot)
    error.value = ''
    frontendStatus.value = ''
    loading.value = true
    try {
      let result
      if (tag === 'current') {
        if (missingSnapshot.value) throw new Error(unavailableSnapshot)
        result = { source: currentSource, documentation: currentDocumentation }
      } else {
        if (!versions.value.some((entry) => entry.tag === tag)) {
          throw new Error('所选后端版本未正式发布，或版本列表尚未读取成功')
        }
        result = await client.backend(tag)
      }
      if (disposed || request !== generation) return
      selected.value = tag
      source.value = result.source
      documentation.value = result.documentation
      loading.value = false
      refreshPending = false
      if (update) updateURL(replace, adminTag)
      if (tag !== 'current') {
        frontendStatus.value = '正在核对管理后台版本'
        await matchFrontend(tag, adminTag, request, list, update)
      }
    } catch (cause) {
      if (disposed || request !== generation) return
      if (automatic) {
        discoveryError.value = cause.message
        refreshPending = true
      } else {
        error.value = cause.message
      }
    } finally {
      if (!disposed && request === generation) loading.value = false
    }
  }

  function refresh(force = false) {
    // 可见性变化或定时刷新不抢占用户正在等待的版本结果。
    if (manualRefresh) return manualRefresh
    if (!force) return discover(false)
    manualRefresh = discover(true).finally(() => { manualRefresh = null })
    return manualRefresh
  }

  async function discover(force) {
    const discovery = ++discoveryGeneration
    const navigation = generation
    discoveryError.value = ''
    const list = client.list('frontend', force).then(
      (entries) => ({ entries }), (cause) => ({ message: cause.message })
    )
    frontendList = list
    try {
      const backend = await client.list('backend', force)
      if (disposed || discovery !== discoveryGeneration) return
      versions.value = backend
      if (navigation !== generation) return
      const url = new URL(location.href)
      const tag = followLatest && backend.length ? backend[0].tag : url.searchParams.get('apiVersion') || selected.value
      const adminTag = followLatest ? '' : url.searchParams.get('adminVersion') || ''
      const snapshot = tag === 'current' ? url.searchParams.get('snapshot') : null
      if (tag === 'current' && !matchesSnapshot(snapshot)) return
      if (tag !== selected.value || !documentation.value || (followLatest && refreshPending)) {
        await select(tag, { adminTag, snapshot, replace: true, automatic: followLatest, list })
      } else if (tag !== 'current') {
        const { entries, message } = await list
        if (disposed || discovery !== discoveryGeneration || navigation !== generation) return
        if (message || frontendStatus.value || (followLatest && matchedTags !== entries.map((entry) => entry.tag).join(','))) {
          await matchFrontend(tag, adminTag, ++generation, list, true)
        }
      }
    } catch (cause) {
      if (disposed || discovery !== discoveryGeneration) return
      discoveryError.value = cause.message
      if (selected.value !== 'current' && !source.value) error.value = '无法核对所选发布版本，请重试版本查询'
    }
  }

  async function choose(tag) {
    followLatest = false
    selected.value = tag
    source.value = null
    updateURL()
    await select(tag, { replace: true })
  }

  function openReference(name) {
    // 已展示后端时，让在途的管理端核对继续完成。
    if (!frontendStatus.value || !source.value) {
      generation++
      loading.value = false
    }
    followLatest = false
    view.value = validViews.includes(name) ? name : ''
    updateURL(false, new URL(location.href).searchParams.get('adminVersion') || '')
  }

  async function handleHistory() {
    const url = new URL(location.href)
    followLatest = !url.searchParams.has('apiVersion') && !url.searchParams.has('snapshot')
    view.value = validViews.includes(url.searchParams.get('view')) ? url.searchParams.get('view') : ''
    await select(url.searchParams.get('apiVersion') || 'current', {
      adminTag: url.searchParams.get('adminVersion') || '',
      snapshot: url.searchParams.get('snapshot'),
      update: false
    })
  }

  function dispose() {
    disposed = true
    generation++
  }

  return {
    selected,
    source,
    documentation,
    versions,
    loading,
    error,
    discoveryError,
    missingSnapshot,
    frontendStatus,
    view,
    referenceHref,
    refresh,
    choose,
    openReference,
    handleHistory,
    dispose,
    refreshInterval: releaseCacheTTL,
    count: computed(() => documentation.value?.apiCatalog.length || 0)
  }
}
