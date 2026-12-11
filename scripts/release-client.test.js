import test from 'node:test'
import assert from 'node:assert/strict'
import { createReleaseClient, publishedReleases, releaseCacheTTL } from '../src/release-client.js'

const release = (version, extra = {}) => ({ tag_name: `v${version}`, published_at: '2026-10-10T00:00:00Z', ...extra })
function documentation(version = '0.10.0') {
  return { schemaVersion: 1, backendVersion: version, compatibleFrontend: { min: '0.10.0', maxExclusive: '0.11.0' },
    apiGroups: ['全部', '示例'], authDescription: { 公开: '无需凭证' },
    apiCatalog: [{ method: 'GET', path: '/example', title: '示例', auth: '公开', parameters: [], responseExample: { code: 0 } }],
    openapi: `info:\n  version: "${version}"\npaths:\n  "/example":\n    get:\n      summary: "示例"\n      x-security-policy: "public"\n`, errorCodes: { groups: [] }, upgradeGuide: '# 升级说明' }
}
function network() {
  const routes = new Map(), calls = []
  const fetcher = async (url, options) => {
    calls.push(url)
    assert.equal(options.credentials, 'omit')
    assert.equal(options.headers?.Authorization, undefined)
    if (new URL(url).pathname.endsWith('/releases')) assert.equal(options.cache, 'no-cache')
    const data = routes.get(url)
    if (data instanceof Response) return data.clone()
    if (data === undefined) throw new Error(`Unexpected URL: ${url}`)
    return new Response(typeof data === 'string' ? data : JSON.stringify(data))
  }
  const addTag = (kind, version, { annotated = false, range, doc = documentation(version), sourceVersion = version } = {}) => {
    const repository = kind === 'backend' ? 'wannanbigpig/gin-layout' : 'wannanbigpig/go-admin-ui'
    const sha = (kind === 'backend' ? 'a' : version.endsWith('2') ? 'b' : 'c').repeat(40)
    routes.set(`https://api.github.com/repos/${repository}/git/ref/tags/v${version}`, { object: { type: annotated ? 'tag' : 'commit', sha: annotated ? 'd'.repeat(40) : sha } })
    if (annotated) routes.set(`https://api.github.com/repos/${repository}/git/tags/${'d'.repeat(40)}`, { object: { type: 'commit', sha } })
    const raw = `https://raw.githubusercontent.com/${repository}/${sha}/`
    if (kind === 'backend') {
      routes.set(raw + 'docs/api-documentation.json', doc)
      routes.set(raw + 'internal/global/common.go', `var Version = "${sourceVersion}"`)
      routes.set(raw + 'docs/release.json', { compatibleFrontend: doc.compatibleFrontend, upgradeGuide: `docs/upgrades/${version}.md` })
    } else {
      routes.set(raw + 'package.json', { version: sourceVersion })
      routes.set(raw + 'docs/release.json', { compatibleBackend: range || { min: '0.10.0', maxExclusive: '0.11.0' } })
    }
    return raw
  }
  return { routes, calls, fetcher, addTag }
}

test('only formal releases enter the selector, ordered by semantic version', () => {
  const result = publishedReleases([release('0.10.2'), release('0.10.10'), release('0.11.0', { draft: true }), release('0.11.0-rc.1'), release('0.12.0', { prerelease: true }), release('0.13.0', { published_at: null }), release('01.0.0')])
  assert.deepEqual(result.map((entry) => entry.tag), ['v0.10.10', 'v0.10.2'])
})

test('release discovery paginates, caches for five minutes and supports forced refresh', async () => {
  const net = network(), stored = new Map()
  let time = 1000
  const storage = { getItem: (key) => stored.get(key), setItem: (key, value) => stored.set(key, value) }
  const url = 'https://api.github.com/repos/wannanbigpig/gin-layout/releases?per_page=100&page='
  const next = 'https://api.github.com/repositories/42/releases?per_page=100&page=2'
  net.routes.set(url + 1, Response.json([release('0.10.0')], { headers: { Link: `<${next}>; rel="next"` } }))
  net.routes.set(next, [release('0.11.0')])
  const client = createReleaseClient({ fetcher: net.fetcher, storage, now: () => time })
  assert.equal((await client.list('backend'))[0].tag, 'v0.11.0')
  assert.equal(net.calls.length, 2)
  await client.list('backend'); assert.equal(net.calls.length, 2)
  await createReleaseClient({ fetcher: net.fetcher, storage, now: () => time }).list('backend'); assert.equal(net.calls.length, 2)
  await client.list('backend', true); assert.equal(net.calls.length, 4)
  time += releaseCacheTTL
  await client.list('backend'); assert.equal(net.calls.length, 6)
})

test('invalid persisted metadata is discarded and rate limits remain visible', async () => {
  const net = network(), url = 'https://api.github.com/repos/wannanbigpig/gin-layout/releases?per_page=100&page=1'
  net.routes.set(url, new Response('', { status: 403 }))
  const storage = { getItem: () => JSON.stringify({ at: 1000, entries: [{ tag: 'v9.0.0', version: '0.10.0' }] }) }
  let clock = 1000
  const client = createReleaseClient({ fetcher: net.fetcher, storage, now: () => clock })
  await assert.rejects(client.list('backend'), /受限/)
  net.routes.set(url, [])
  await assert.rejects(client.list('backend'), /受限/)
  clock += 60_000
  assert.deepEqual(await client.list('backend'), [])
})

test('annotated tags resolve to a commit and documentation must agree with that source', async () => {
  const net = network()
  net.addTag('backend', '0.10.0', { annotated: true })
  const client = createReleaseClient({ fetcher: net.fetcher })
  const result = await client.backend('v0.10.0')
  assert.equal(result.source.commit, 'a'.repeat(40))
  assert.equal(result.documentation.apiCatalog[0].path, '/example')
  assert.ok(net.calls.some((url) => url.includes(`/git/tags/${'d'.repeat(40)}`)))
  assert.ok(net.calls.filter((url) => url.includes('raw.githubusercontent')).every((url) => url.includes('a'.repeat(40))))
  const broken = network(); broken.addTag('backend', '0.10.0', { sourceVersion: '0.11.0' })
  await assert.rejects(createReleaseClient({ fetcher: broken.fetcher }).backend('v0.10.0'), /源码版本/)
  const mismatch = network(); mismatch.addTag('backend', '0.10.0', { doc: documentation('0.11.0') })
  await assert.rejects(createReleaseClient({ fetcher: mismatch.fetcher }).backend('v0.10.0'), /文档版本/)
})

test('missing version documentation and conflicting backend compatibility are rejected', async () => {
  for (const missing of [true, false]) {
    const net = network(), raw = net.addTag('backend', '0.10.0')
    if (missing) net.routes.set(raw + 'docs/api-documentation.json', new Response('', { status: 404 }))
    else net.routes.set(raw + 'docs/release.json', { compatibleFrontend: { min: '0.11.0', maxExclusive: '0.12.0' }, upgradeGuide: 'docs/upgrades/0.10.0.md' })
    await assert.rejects(createReleaseClient({ fetcher: net.fetcher }).backend('v0.10.0'), missing ? /未提供/ : /发布兼容声明/)
  }
})

test('newest compatible admin tag must satisfy both directions and its own source version', async () => {
  const net = network()
  net.addTag('frontend', '0.10.3', { range: { min: '0.11.0', maxExclusive: '0.12.0' } })
  net.addTag('frontend', '0.10.2')
  const entries = publishedReleases([release('0.10.2'), release('0.10.3')])
  const client = createReleaseClient({ fetcher: net.fetcher }), range = { min: '0.10.0', maxExclusive: '0.11.0' }
  assert.equal((await client.compatibleFrontend('0.10.0', range, entries)).source.tag, 'v0.10.2')
  assert.equal(await client.compatibleFrontend('0.9.0', range, entries), null)
  await assert.rejects(client.compatibleFrontend('0.10.0', range, entries, 'v0.10.3'), /不支持/)
  await assert.rejects(client.compatibleFrontend('0.10.0', range, entries, 'v0.11.0'), /未正式发布/)
  const mismatch = network(); mismatch.addTag('frontend', '0.10.2', { sourceVersion: '0.10.3' })
  await assert.rejects(createReleaseClient({ fetcher: mismatch.fetcher }).frontend('v0.10.2'), /package.json/)
})

test('manual refresh also respects GitHub retry and reset deadlines', async () => {
  let clock = 100_000
  let calls = 0
  const client = createReleaseClient({
    now: () => clock,
    fetcher: async () => {
      calls++
      if (calls > 1) return Response.json([])
      return new Response('', {
        status: 429,
        headers: {
          'Retry-After': '10',
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': '120'
        }
      })
    }
  })
  await assert.rejects(client.list('backend'), /受限/)
  clock += 11_000
  await assert.rejects(client.list('frontend', true), /受限/)
  assert.equal(calls, 1)
  clock += 10_000
  assert.deepEqual(await client.list('frontend', true), [])
})

test('simultaneous tabs share a single Release list per cache interval', async () => {
  const net = network(), saved = new Map()
  let time = 1000, queue = Promise.resolve()
  const locks = { request: (_key, load) => (queue = queue.then(load)) }
  const storage = { getItem: (key) => saved.get(key), setItem: (key, value) => saved.set(key, value) }
  const options = { fetcher: net.fetcher, locks, storage, now: () => time }
  const first = createReleaseClient(options), second = createReleaseClient(options)
  net.routes.set('https://api.github.com/repos/wannanbigpig/gin-layout/releases?per_page=100&page=1', [release('0.10.0')])
  await Promise.all([first.list('backend'), second.list('backend'), first.list('backend')])
  assert.equal(net.calls.length, 1)
  time += releaseCacheTTL
  await Promise.all([second.list('backend'), first.list('backend')])
  assert.equal(net.calls.length, 2)
  await first.list('backend', true)
  assert.equal(net.calls.length, 3)
})

test('manual and automatic refresh share the same in-flight Release request', async () => {
  let calls = 0
  const oldest = Promise.withResolvers()
  const started = Promise.withResolvers()
  const client = createReleaseClient({ fetcher: async () => {
    if (++calls === 1) {
      started.resolve()
      return oldest.promise
    }
    return Response.json([release('0.11.1')])
  } })
  const automatic = client.list('backend')
  await started.promise
  const manual = client.list('backend', true)
  oldest.resolve(Response.json([release('0.11.0')]))
  const [first, joined] = await Promise.all([automatic, manual])
  assert.equal(calls, 1)
  assert.deepEqual(joined, first)
  assert.equal((await client.list('backend', true))[0].tag, 'v0.11.1')
  assert.equal((await client.list('backend'))[0].tag, 'v0.11.1')
  assert.equal(calls, 2)
})

test('manual refresh can upgrade a pending cache check after another tab has refreshed', async () => {
  const saved = new Map(), finishFirst = Promise.withResolvers(), firstStarted = Promise.withResolvers()
  let calls = 0, time = 1000, queue = Promise.resolve()
  const locks = { request: (_key, load) => (queue = queue.then(load)) }
  const storage = { getItem: (key) => saved.get(key), setItem: (key, value) => saved.set(key, value) }
  const fetcher = async () => {
    if (++calls === 1) {
      firstStarted.resolve()
      return finishFirst.promise
    }
    time++
    return Response.json([release('0.11.1')])
  }
  const options = { fetcher, locks, storage, now: () => time }
  const first = createReleaseClient(options), second = createReleaseClient(options)
  const shared = first.list('backend')
  await firstStarted.promise
  const cachedOrAutomatic = second.list('backend')
  const manual = second.list('backend', true)
  finishFirst.resolve(Response.json([release('0.11.0')]))
  const [firstTab, automatic, forced] = await Promise.all([shared, cachedOrAutomatic, manual])
  assert.equal(firstTab[0].tag, 'v0.11.0')
  assert.equal(forced[0].tag, 'v0.11.1')
  assert.deepEqual(automatic, forced)
  assert.equal(calls, 2)
  assert.equal((await first.list('backend'))[0].tag, 'v0.11.1')
})
