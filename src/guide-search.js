import { ref } from 'vue'

export function searchGuides(guides, contents, query) {
  const keyword = query.trim().toLowerCase()
  if (!keyword) return guides
  return guides.flatMap((guide) => {
    const markdown = contents[guide.id] || ''
    const index = markdown.toLowerCase().indexOf(keyword)
    if (index < 0) {
      const metadata = `${guide.title} ${guide.shortTitle} ${guide.category}`.toLowerCase()
      return metadata.includes(keyword) ? [{ ...guide, snippet: guide.shortTitle, hash: '' }] : []
    }
    let headingCount = 0
    let fence = ''
    for (const line of markdown.matchAll(/^(`{3,}|~{3,}).*$|^#{2,3}\s+.+$/gm)) {
      if (line.index > index) break
      if (line[1]) {
        const marker = line[1][0]
        fence = fence === marker ? '' : fence || marker
      } else if (!fence) headingCount++
    }
    const lineStart = markdown.lastIndexOf('\n', index) + 1
    const lineEnd = markdown.indexOf('\n', index)
    const start = Math.max(lineStart, index - 35)
    const snippet = (start > lineStart ? '…' : '') + markdown.slice(start, Math.min(lineEnd < 0 ? markdown.length : lineEnd, index + keyword.length + 90))
      .replace(/\*\*|`{1,3}|^#{1,6}\s+|^[-*>]\s+/gm, '').replace(/\s*\|\s*/g, ' · ').replace(/\s+/g, ' ').trim()
    return [{ ...guide, snippet, hash: headingCount ? `#section-${headingCount}` : '' }]
  })
}

// 首次搜索才加载正文；成功内容保留缓存，失败的文档可以单独重试。
export function useGuideSearch(loaders) {
  const contents = ref({})
  const loading = ref(false)
  const error = ref(false)
  let pending = null
  let disposed = false

  function load() {
    if (disposed) return Promise.resolve()
    if (pending) return pending
    loading.value = true
    error.value = false
    pending = Promise.allSettled(Object.entries(loaders).filter(([id]) => !Object.hasOwn(contents.value, id)).map(async ([id, loader]) => {
      const result = await loader()
      if (!disposed) contents.value[id] = result.default ?? result
    })).then((results) => {
      if (!disposed) {
        error.value = results.some((result) => result.status === 'rejected')
        loading.value = false
      }
    }).finally(() => { pending = null })
    return pending
  }

  return { contents, loading, error, load, dispose: () => { disposed = true } }
}
