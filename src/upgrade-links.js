const linkOrigin = 'https://docs.invalid'

export function upgradeSnapshotHref(snapshot) {
  return `/api/?apiVersion=current&snapshot=${snapshot}&view=upgrade`
}

export function upgradeResourcePath(source, filename) {
  return `/api-current/upgrade-resources/${source.snapshot}/${filename.slice(0, -3)}/`
}

export function upgradeLink(href, source, from = '/docs/upgrades/') {
  if (href.startsWith('#')) return href
  const target = new URL(href, linkOrigin + from)
  if (target.origin !== linkOrigin) return href
  const filename = target.pathname.replace(/^\/docs\//, '')
  if (source.upgradeResources?.includes(filename)) return upgradeResourcePath(source, filename) + target.hash
  if (source.snapshot && target.pathname === `/docs/upgrades/${source.backendVersion}.md` && from === '/docs/') {
    return upgradeSnapshotHref(source.snapshot) + target.hash
  }
  return `${source.repository}/blob/${source.commit}${target.pathname}${target.search}${target.hash}`
}
