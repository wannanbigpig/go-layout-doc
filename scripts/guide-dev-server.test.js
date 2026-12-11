import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

test('Vite direct navigation selects the documentation entry for guide URLs', async () => {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    await server.listen()
    const origin = `http://127.0.0.1:${server.httpServer.address().port}`
    for (const path of ['/docs/', '/docs/permissions/', '/docs/task-runtime?guide=permissions']) {
      const response = await fetch(origin + path, { headers: { Accept: 'text/html' } })
      assert.equal(response.status, 200)
      assert.match(await response.text(), /id="docs-app"/, path)
    }
    const api = await fetch(origin + '/api/')
    assert.match(await api.text(), /id="api-app"/)
  } finally {
    await server.close()
  }
})
