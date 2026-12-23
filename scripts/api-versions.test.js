import test from 'node:test'
import assert from 'node:assert/strict'
import { useAPIVersions } from '../src/api-versions.js'
import bundledSource from '../src/data/api-source.json' with { type: 'json' }

const range = { min: '0.10.0', maxExclusive: '0.12.0' }
const releases = (...tags) => tags.map((tag) => ({ tag, version: tag.slice(1) }))
function fixture(href = 'https://docs.example/api/') {
  const location = { href }, history = { pushState: (_, __, url) => { location.href = String(url) }, replaceState: (_, __, url) => { location.href = String(url) } }
  let backend = releases('v0.11.0', 'v0.10.0'), frontend = releases('v0.10.2')
  const calls = [], client = {
    list: async (kind) => kind === 'backend' ? backend : frontend,
    backend: async (tag) => {
      calls.push(tag)
      const version = tag.slice(1)
      return { source: { tag, backendVersion: version, frontend: null, compatibility: { frontend: range } },
        documentation: { compatibleFrontend: range, apiCatalog: [{ path: `/version/${version}`, parameters: [{ name: version }], responseExample: { version } }] } }
    },
    compatibleFrontend: async (_, __, entries, requestedTag) => {
      const tag = requestedTag || entries[0]?.tag
      return tag ? { source: { tag, state: 'tagged' }, compatibleBackend: range } : null
    }
  }
  const state = useAPIVersions({ client, location, history })
  return { state, client, calls, location, backend: (value) => { backend = value }, frontend: (value) => { frontend = value } }
}

test('unversioned visitors follow new releases; pinned URLs preserve the requested backend/admin pair', async () => {
  const f = fixture()
  await f.state.refresh()
  assert.equal(f.state.selected.value, 'v0.11.0')
  assert.equal(new URL(f.location.href).searchParams.get('adminVersion'), 'v0.10.2')
  f.backend(releases('v0.11.1', 'v0.11.0', 'v0.10.0')); f.frontend(releases('v0.10.3', 'v0.10.2'))
  await f.state.refresh(true)
  assert.equal(f.state.source.value.tag, 'v0.11.1')
  assert.equal(f.state.source.value.frontend.tag, 'v0.10.3')
  const pinned = fixture('https://docs.example/api/?apiVersion=v0.10.0&adminVersion=v0.10.2&view=errors')
  await pinned.state.refresh()
  assert.equal(pinned.state.selected.value, 'v0.10.0')
  assert.equal(pinned.state.source.value.frontend.tag, 'v0.10.2')
  assert.equal(pinned.state.view.value, 'errors')
})

test('switching versions replaces business fields and examples, and produces reloadable reference links', async () => {
  const f = fixture(); await f.state.refresh(); await f.state.choose('v0.10.0')
  const api = f.state.documentation.value.apiCatalog[0]
  assert.equal(api.path, '/version/0.10.0')
  assert.equal(api.parameters[0].name, '0.10.0')
  assert.equal(api.responseExample.version, '0.10.0')
  const link = new URL(f.state.referenceHref('upgrade'), f.location.href)
  assert.equal(link.searchParams.get('apiVersion'), 'v0.10.0')
  assert.equal(link.searchParams.get('adminVersion'), 'v0.10.2')
  assert.equal(link.searchParams.get('view'), 'upgrade')
  f.state.openReference('upgrade'); f.state.openReference('')
  assert.equal(new URL(f.location.href).searchParams.has('view'), false)
  f.location.href = 'https://docs.example/api/?apiVersion=v0.11.0&view=versions'
  await f.state.handleHistory()
  assert.equal(f.state.source.value.tag, 'v0.11.0')
  assert.equal(f.state.view.value, 'versions')
})

test('unknown or unavailable version never displays another version catalog', async () => {
  const f = fixture('https://docs.example/api/?apiVersion=v9.0.0')
  assert.equal(f.state.documentation.value, null)
  await f.state.refresh(); assert.match(f.state.error.value, /未正式发布/)
  assert.equal(f.state.documentation.value, null)
  await f.state.choose('v0.10.0'); assert.ok(f.state.documentation.value)
  f.client.backend = async () => { throw new Error('该版本缺少文档') }
  await f.state.choose('v0.11.0')
  assert.match(f.state.error.value, /缺少文档/)
  assert.equal(f.state.documentation.value, null)
  assert.equal(new URL(f.location.href).searchParams.get('apiVersion'), 'v0.11.0')
})

test('failed discovery retains the bundled source identity but cannot validate an explicit tag', async () => {
  for (const pinned of [false, true]) {
    const f = fixture(`https://docs.example/api/${pinned ? '?apiVersion=v0.10.0' : ''}`)
    f.client.list = async () => { throw new Error('版本查询受限') }
    await f.state.refresh()
    assert.match(f.state.discoveryError.value, /受限/)
    if (pinned) { assert.equal(f.state.documentation.value, null); assert.match(f.state.error.value, /无法核对/) }
    else { assert.equal(f.state.selected.value, 'current'); assert.deepEqual(f.state.source.value, bundledSource); assert.ok(f.state.documentation.value) }
  }
})

test('a backend without a compatible formal admin release can still show its own API documentation', async () => {
  const f = fixture(); f.frontend([]); await f.state.refresh()
  assert.ok(f.state.documentation.value)
  assert.equal(f.state.source.value.frontend, null)
  assert.equal(f.state.error.value, '')
})

test('manual refresh matches a newly published admin for a pinned backend without replacing a matched pair', async () => {
  const f = fixture('https://docs.example/api/?apiVersion=v0.10.0&view=versions')
  f.frontend([])
  await f.state.refresh()
  assert.equal(f.state.source.value.frontend, null)

  f.frontend(releases('v0.10.3'))
  await f.state.refresh(true)
  assert.equal(f.state.source.value.frontend?.tag, 'v0.10.3')
  assert.equal(new URL(f.location.href).searchParams.get('adminVersion'), 'v0.10.3')

  f.frontend(releases('v0.10.4', 'v0.10.3'))
  await f.state.refresh(true)
  assert.equal(f.state.source.value.frontend.tag, 'v0.10.3')
  assert.equal(f.state.source.value.tag, 'v0.10.0')
  assert.deepEqual(f.calls, ['v0.10.0'])
})

test('unchanged automatic refresh does not clear the catalog or repeat version requests', async () => {
  const f = fixture(); await f.state.refresh(); await f.state.refresh(true)
  assert.deepEqual(f.calls, ['v0.11.0'])
  assert.ok(f.state.documentation.value)
  f.frontend(releases('v0.10.3', 'v0.10.2')); await f.state.refresh(true)
  assert.equal(f.state.source.value.frontend.tag, 'v0.10.3')
})

test('automatic discovery cannot replace a manual refresh in progress', async () => {
  const f = fixture()
  await f.state.refresh()
  const latest = Promise.withResolvers()
  const original = f.client.list
  f.client.list = (kind, force) => kind === 'backend' && force ? latest.promise : original(kind)
  const manual = f.state.refresh(true)
  const automatic = f.state.refresh()
  latest.resolve(releases('v0.11.1', 'v0.11.0'))
  await Promise.all([automatic, manual])
  assert.equal(f.state.source.value.tag, 'v0.11.1')
  assert.equal(f.state.versions.value[0].tag, 'v0.11.1')
  assert.equal(new URL(f.location.href).searchParams.get('apiVersion'), 'v0.11.1')
})

test('reading reference pages pins the visible version instead of changing content during reading', async () => {
  const f = fixture(); await f.state.refresh(); f.state.openReference('upgrade')
  f.backend(releases('v0.11.1', 'v0.11.0')); await f.state.refresh(true)
  assert.equal(f.state.source.value.tag, 'v0.11.0')
  assert.equal(f.state.view.value, 'upgrade')
})

test('late requests and disposal cannot overwrite the active version', async () => {
  const f = fixture(); await f.state.refresh()
  let resolve
  const original = f.client.backend
  f.client.backend = (tag) => tag === 'v0.10.0' ? new Promise((done) => { resolve = done }) : original(tag)
  const pending = f.state.choose('v0.10.0')
  const requested = new URL(f.location.href).searchParams
  assert.equal(requested.get('apiVersion'), 'v0.10.0')
  assert.equal(requested.has('adminVersion'), false)
  assert.equal(f.state.documentation.value, null)
  assert.equal(f.state.loading.value, true)
  await f.state.choose('v0.11.0')
  resolve(await original('v0.10.0')); await pending
  assert.equal(f.state.source.value.tag, 'v0.11.0')
  const disposed = f.state.choose('v0.10.0'); f.state.dispose()
  resolve(await original('v0.10.0')); await disposed
  assert.equal(f.state.source.value, null)
})

test('late release discovery cannot override a user selection', async () => {
  const f = fixture(); await f.state.refresh()
  let resolve
  f.client.list = (kind) => kind === 'backend' ? new Promise((done) => { resolve = done }) : Promise.resolve(releases('v0.10.2'))
  const pending = f.state.refresh(true)
  await f.state.choose('v0.10.0')
  resolve(releases('v0.11.1', 'v0.11.0', 'v0.10.0')); await pending
  assert.equal(f.state.source.value.tag, 'v0.10.0')
})

test('automatic metadata failure keeps the last readable catalog and retries later', async () => {
  const f = fixture()
  const backend = f.client.backend
  f.client.backend = async () => {
    throw new Error('下载失败')
  }
  await f.state.refresh()
  assert.equal(f.state.selected.value, 'current')
  assert.deepEqual(f.state.source.value, bundledSource)
  assert.ok(f.state.documentation.value)
  assert.match(f.state.discoveryError.value, /下载失败/)
  f.client.backend = backend
  await f.state.refresh()
  assert.equal(f.state.selected.value, 'v0.11.0')
})

test('opening a bundled reference during discovery pins the visible documentation', async () => {
  const f = fixture()
  let markDownloadStarted
  let finishDownload
  const downloadStarted = new Promise((resolve) => {
    markDownloadStarted = resolve
  })
  const downloadFinished = new Promise((resolve) => {
    finishDownload = resolve
  })
  const backend = f.client.backend
  f.client.backend = async (tag) => {
    markDownloadStarted()
    await downloadFinished
    return backend(tag)
  }
  const pending = f.state.refresh()
  await downloadStarted
  f.state.openReference('upgrade')
  finishDownload()
  await pending
  assert.equal(f.state.selected.value, 'current')
  assert.deepEqual(f.state.source.value, bundledSource)
  assert.equal(f.state.view.value, 'upgrade')
  assert.equal(f.state.loading.value, false)
})

test('backend documentation is available before admin discovery settles and survives its failure', async () => {
  const f = fixture('https://docs.example/api/?apiVersion=v0.10.0&adminVersion=v0.10.2')
  const original = f.client.list
  let rejectAdmin
  f.client.list = (kind) => kind === 'frontend' ? new Promise((_, reject) => { rejectAdmin = reject }) : original(kind)
  const refreshing = f.state.refresh()
  await new Promise((done) => setImmediate(done))
  assert.equal(f.state.source.value.tag, 'v0.10.0')
  assert.ok(f.state.documentation.value)
  assert.equal(f.state.loading.value, false)
  rejectAdmin(new Error('admin offline'))
  await refreshing
  assert.equal(f.state.error.value, '')
  assert.match(f.state.frontendStatus.value, /admin offline/)
  assert.equal(new URL(f.location.href).searchParams.get('adminVersion'), 'v0.10.2')
  f.client.list = original
  await f.state.refresh(true)
  assert.equal(f.state.source.value.frontend.tag, 'v0.10.2')
  assert.equal(f.state.frontendStatus.value, '')
})

test('a failed pinned admin compatibility check leaves the backend and requested pair available', async () => {
  const f = fixture('https://docs.example/api/?apiVersion=v0.10.0&adminVersion=v0.10.2')
  f.client.compatibleFrontend = async () => { throw new Error('管理后台版本资料读取失败') }
  await f.state.refresh()
  assert.equal(f.state.source.value.tag, 'v0.10.0')
  assert.equal(f.state.source.value.frontend, null)
  assert.ok(f.state.documentation.value)
  assert.match(f.state.frontendStatus.value, /版本资料读取失败/)
  const href = new URL(f.state.referenceHref('versions'), f.location.href)
  assert.equal(href.searchParams.get('adminVersion'), 'v0.10.2')
})

test('built-in reference URLs pin the complete snapshot and expired pins require a choice', async () => {
  const f = fixture('https://docs.example/api/?apiVersion=current')
  assert.ok(f.state.documentation.value, 'legacy current link opens the built-in docs')
  const pinned = new URL(f.state.referenceHref('upgrade'), f.location.href)
  assert.equal(pinned.searchParams.get('snapshot'), bundledSource.snapshot)
  assert.ok(fixture(pinned.href).state.documentation.value)
  pinned.searchParams.set('snapshot', 'expired')
  const expired = fixture(pinned.href)
  assert.equal(expired.state.documentation.value, null)
  assert.equal(expired.state.missingSnapshot.value, true)
  await expired.state.refresh()
  assert.equal(expired.state.documentation.value, null)
  assert.equal(new URL(expired.location.href).searchParams.get('snapshot'), 'expired')
  await expired.state.choose('current')
  assert.equal(expired.state.missingSnapshot.value, false)
  assert.ok(expired.state.documentation.value)
  assert.equal(new URL(expired.location.href).searchParams.get('snapshot'), bundledSource.snapshot)
  expired.location.href = pinned.href
  await expired.state.handleHistory()
  assert.equal(expired.state.documentation.value, null)
  assert.equal(expired.state.missingSnapshot.value, true)
})
