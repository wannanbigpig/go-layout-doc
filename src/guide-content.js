import { ref } from 'vue'

export const guideFiles = { overview: 'README.md', permissions: 'permissions.md', 'system-config': 'system-config.md', 'sms-providers': 'sms-providers.md', 'storage-providers': 'storage-providers.md', 'task-runtime': 'task-runtime.md', 'deployment-upgrades': 'deployment-upgrades.md' }

export function guidePath(id, hash = '') {
  return (id === 'overview' ? '/docs/' : `/docs/${id}/`) + hash
}

export function resolveGuide(location) {
  const requested = new URLSearchParams(location.search).get('guide') || location.pathname.split('/')[2]
  return Object.hasOwn(guideFiles, requested) ? requested : 'overview'
}

export function guideHref(href, files) {
  if (/^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith('//')) return href
  const url = new URL(href, 'https://docs.invalid/docs/')
  if (href.startsWith('?guide=')) {
    return Object.hasOwn(files, url.searchParams.get('guide')) ? url.search + url.hash : href
  }
  const filename = url.pathname.split('/').pop()
  const guide = Object.keys(files).find((id) => files[id] === filename)
  if (!guide) return href
  url.searchParams.delete('guide')
  return guidePath(guide) + url.search + url.hash
}

// 动态 import 无法取消；仅当前导航可提交正文、错误和加载状态。
export function useGuideContent(loaders, applyContent) {
  const loading = ref(false)
  const error = ref(null)
  const cache = new Map()
  let requestId = 0
  let disposed = false

  async function load(id) {
    if (disposed) return
    const currentRequest = ++requestId
    loading.value = true
    error.value = null

    try {
      if (!cache.has(id)) {
        const module = await loaders[id]()
        cache.set(id, module.default ?? module)
      }
      if (disposed || currentRequest !== requestId) return
      applyContent(cache.get(id))
    } catch (cause) {
      if (!disposed && currentRequest === requestId) error.value = cause
    } finally {
      if (!disposed && currentRequest === requestId) loading.value = false
    }
  }

  function dispose() {
    disposed = true
  }

  return { loading, error, load, dispose }
}
