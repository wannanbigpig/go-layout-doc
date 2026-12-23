import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { queryExample, queryPairs } from '../src/api-documentation.js'
import { apiCatalog } from '../src/data/api-catalog.js'

const endpoint = (method, path) => {
  const result = apiCatalog.find((item) => item.method === method && item.path === `/admin/v1/${path}`)
  assert.ok(result, `${method} ${path} must be documented`)
  return result
}

test('personal groups, export summary and notification deletion have usable contracts', () => {
  assert.deepEqual(endpoint('GET', 'todo/groups').responseExample.data, { groups: [{ id: 3, name: '工作' }] })
  assert.deepEqual(endpoint('POST', 'todo/group/create').requestBody, { name: '工作' })
  assert.deepEqual(endpoint('POST', 'todo/group/rename').requestBody, { id: 3, name: '项目工作' })
  assert.deepEqual(endpoint('POST', 'todo/group/delete').requestBody, { id: 3 })
  assert.deepEqual(endpoint('POST', 'todo/group/move').requestBody, { id: 12, group_id: 3 })
  assert.equal(endpoint('POST', 'todo/group/move').responseExample.data.group_id, 3)
  assert.deepEqual(Object.keys(endpoint('GET', 'system/export/summary').responseExample.data).sort(),
    ['total', 'pending', 'running', 'retrying', 'success', 'failed', 'canceled', 'timeout', 'interrupted'].sort())
  assert.deepEqual(endpoint('POST', 'system/notification/delete').requestBody, { id: 15 })
})

test('the system configuration guide uses the personal preference API for reminder lead time', () => {
  const guide = fs.readFileSync(new URL('../docs/system-config.md', import.meta.url), 'utf8')
  const preference = endpoint('GET', 'todo/reminder-preference')
  assert.ok(guide.includes(preference.path))
  assert.ok(guide.includes('`lead_minutes`'))
  assert.ok(guide.includes(String(preference.responseExample.data.lead_minutes)))
  assert.doesNotMatch(guide, /^\| `todo\.reminder_lead_minutes`/m)
})

test('the task guide and API examples distinguish delivery, execution and cancellation notifications', () => {
  const guide = fs.readFileSync(new URL('../docs/task-runtime.md', import.meta.url), 'utf8')
  const definitions = endpoint('GET', 'task/list')
  assert.ok(guide.includes(definitions.path))
  assert.ok(guide.includes('business_submit_only=true'))
  assert.equal(definitions.responseExample.data.data[0].business_submit_only, true)
  const cancel = endpoint('POST', 'task/run/cancel')
  assert.ok(guide.includes(cancel.path))
  assert.equal(cancel.responseExample.data.status, 9)
  const list = endpoint('GET', 'task/run/list')
  const detail = endpoint('GET', 'task/run/detail')
  for (const field of ['can_cancel', 'cancel_block_reason', 'dispatch_status', 'cancel_sync_status']) {
    assert.ok(guide.includes(`\`${field}\``))
    assert.ok(list.description.includes(field))
    assert.ok(detail.description.includes(field))
    assert.equal(list.responseExample.data.data[0][field], detail.responseExample.data[field])
  }
  assert.equal(detail.responseExample.data.dispatch_status, 'sent')
  assert.equal(detail.responseExample.data.cancel_sync_status, 'pending')
  assert.equal(detail.responseExample.data.status, 3)
})

test('personal export detail uses its public ID and excludes operational identifiers', () => {
  const detail = endpoint('GET', 'system/export/detail')
  assert.deepEqual(detail.parameters.map((item) => item.name), ['public_id'])
  assert.equal(detail.parameters[0].required, true)
  for (const item of [detail.responseExample.data, endpoint('GET', 'system/export/list').responseExample.data.data[0]]) {
    assert.match(item.public_id, /^[0-9a-f-]{36}$/)
    assert.ok(Number.isInteger(item.status) && item.status >= 1 && item.status <= 8)
    assert.ok([1, 2].includes(item.scene))
    for (const field of ['id', 'task_run_id', 'trigger_user_id', 'file_id', 'queue', 'error_message', 'can_cancel', 'cancel_block_reason', 'dispatch_status', 'cancel_sync_status']) {
      assert.equal(field in item, false, `personal export must not advertise ${field}`)
    }
  }
  assert.ok(endpoint('GET', 'system/export/list').responseExample.data.summary)
})

test('todo list and summary document optional group filtering and list summary', () => {
  for (const path of ['todo/list', 'todo/summary']) {
    const group = endpoint('GET', path).parameters.find((item) => item.name === 'group_id')
    assert.equal(group?.required, false)
    assert.match(group.description, /0/)
  }
  assert.ok(endpoint('GET', 'todo/list').responseExample.data.summary)
})

test('update payloads preserve required fields and exclude immutable fields', () => {
  const requiredByPath = {
    'admin-user/update': ['id'],
    'permission/update': ['id', 'name', 'sort'],
    'menu/update': ['id', 'title_i18n', 'type'],
    'role/update': ['id', 'name'],
    'department/update': ['id', 'name'],
    'product/update': ['id', 'name'],
    'system/config/update': ['id', 'config_key', 'config_name_i18n', 'value_type'],
    'system/dict/type/update': ['id', 'type_name_i18n'],
    'system/dict/item/update': ['id', 'type_code', 'label_i18n', 'value'],
  }
  for (const [path, required] of Object.entries(requiredByPath)) {
    const item = endpoint('POST', path)
    assert.deepEqual(item.parameters.filter((field) => field.required).map((field) => field.name).sort(), required.sort(), path)
    assert.deepEqual(item.responseExample.data, {})
  }
  for (const [path, immutable] of [['role', 'code'], ['system/dict/type', 'type_code']]) {
    assert.ok(immutable in endpoint('POST', `${path}/create`).requestBody)
    const update = endpoint('POST', `${path}/update`)
    assert.equal(immutable in update.requestBody, false)
    assert.equal(update.parameters.some((field) => field.name === immutable), false)
  }
})

test('product menu examples share the semantic component key', () => {
  const guide = fs.readFileSync(new URL('../docs/permissions.md', import.meta.url), 'utf8')
  const guideKeys = [...guide.matchAll(/"component_key"\s*:\s*"([^"]+)"/g)].map((match) => match[1])
  assert.deepEqual(guideKeys, ['product:index'])
  assert.equal(endpoint('POST', 'menu/update').requestBody.component_key, guideKeys[0])
})

test('product menu example resolves to the actual frontend product page', (t) => {
  // 配对检出时核对真实前端；独立官网 CI 可显式传入映射文件路径。
  const mapPath = process.env.FRONTEND_COMPONENT_MAP_PATH || fileURLToPath(
    new URL('../../../frontend/x-l-admin-vue3/src/router/componentMap.ts', import.meta.url))
  if (!process.env.FRONTEND_COMPONENT_MAP_PATH && !fs.existsSync(mapPath)) {
    t.skip('paired frontend checkout unavailable; set FRONTEND_COMPONENT_MAP_PATH to verify its contract')
    return
  }
  const mapSource = fs.readFileSync(mapPath, 'utf8')
  const mappings = new Map([...mapSource.matchAll(/'([^']+)'\s*:\s*\(\)\s*=>\s*import\('(@\/[^']+)'\)/g)]
    .map((match) => [match[1], match[2]]))
  const componentPath = mappings.get(endpoint('POST', 'menu/update').requestBody.component_key)
  assert.equal(componentPath, '@/views/business/product/index.vue', 'example must open the real product page')
  assert.ok(fs.existsSync(path.resolve(path.dirname(mapPath), '..', componentPath.slice(2))),
    'mapped product component must exist')
})

test('login, refresh and token-check samples match the response envelope', () => {
  assert.deepEqual(Object.keys(endpoint('GET', 'login-captcha').responseExample.data).sort(), ['answer', 'b64s', 'id'])
  const assertSession = (session) => {
    assert.deepEqual(Object.keys(session).sort(), [
      'access_seconds', 'idle_expires_at', 'refresh_seconds', 'server_time', 'session_expires_at', 'session_id', 'warning_seconds',
    ])
    assert.equal(typeof session.session_id, 'string')
    assert.ok(session.session_id.length > 0)
    assert.ok(session.idle_expires_at > session.server_time)
    assert.ok(session.session_expires_at > session.server_time)
  }
  assertSession(endpoint('POST', 'auth/activity').responseExample.data)
  for (const path of ['login', 'login/sms', 'auth/refresh']) {
    const data = endpoint('POST', path).responseExample.data
    const expectedFields = path === 'auth/refresh'
      ? ['access_token', 'expires_at', 'previous_session_id', 'session', 'token_type']
      : ['access_token', 'expires_at', 'session', 'token_type']
    assert.deepEqual(Object.keys(data).sort(), expectedFields)
    assertSession(data.session)
    assert.equal(Number.isInteger(data.expires_at), true)
    assert.ok(data.expires_at > 1_000_000_000)
  }
  assert.deepEqual(endpoint('GET', 'auth/check-token').responseExample.data, { result: true })
})

test('article examples use numeric workflow values in filters, JSON bodies and responses', () => {
  const list = endpoint('GET', 'article/list')
  const status = list.parameters.find((item) => item.name === 'status')
  assert.equal(status.type, 'integer')
  assert.ok([1, 2, 3, 4, 5, 6].includes(status.example))
  for (const path of ['article/create', 'article/update']) {
    const write = endpoint('POST', path)
    assert.equal(write.parameters.find((item) => item.name === 'visibility').type, 'integer')
    assert.ok([1, 2, 3].includes(write.requestBody.visibility))
  }

  const detail = endpoint('GET', 'article/detail').responseExample.data
  const actions = [1, 2, 3, 4, 5, 6, 7, 8]
  for (const revision of [list.responseExample.data.data[0], detail]) {
    assert.ok([1, 2, 3, 4, 5, 6].includes(revision.status))
    assert.ok([1, 2, 3].includes(revision.visibility))
    assert.ok(Array.isArray(revision.allowed_actions))
    assert.ok(revision.allowed_actions.every((action) => action !== 1 && actions.includes(action)))
  }
  assert.ok(detail.history.length > 0)
  assert.ok(detail.history.every((event) => actions.includes(event.action)))
})

test('array responses use data.result, consistent with the shared response writer', () => {
  for (const item of apiCatalog) {
    assert.equal(Array.isArray(item.responseExample?.data), false, `${item.method} ${item.path}`)
  }
})

test('probes, menu initialization and WebSocket examples use their protocol shapes', () => {
  const probe = (path) => apiCatalog.find((item) => item.path === path).responseExample
  assert.equal(probe('/ping'), 'pong')
  const readiness = probe('/health/readiness')
  assert.equal(readiness.dependencies.mysql.ready, true)
  assert.equal(readiness.ready, true)
  assert.ok(Array.isArray(endpoint('GET', 'admin-user/user-menu-info').responseExample.data.result))
  assert.deepEqual(Object.keys(endpoint('POST', 'common/ws-ticket').responseExample.data), ['ticket'])
  assert.equal(endpoint('GET', 'common/ws').responseExample, 'HTTP/1.1 101 Switching Protocols')
})

test('upload limits distinguish file size from the local multipart request budget', () => {
  const options = endpoint('GET', 'system/file/upload/options').responseExample.data
  assert.equal(options.max_file_size_mb, 10)
  assert.equal(options.max_upload_body_mb, 256)
  assert.equal(options.supports_direct_upload, false)
})


test('file-type query examples use CSV while JSON request bodies retain arrays', () => {
  for (const path of ['system/file/list', 'system/file/trash/list']) {
    const field = endpoint('GET', path).parameters.find((item) => item.name === 'file_type')
    assert.equal(queryExample(field), '1,2')
    assert.deepEqual(field.example, [1, 2])
  }
  assert.deepEqual(endpoint('POST', 'system/file/export').requestBody.file_type, [1, 2])
  assert.equal(queryExample({ name: 'page', example: 0 }), '0')
  assert.equal(queryExample({ name: 'keyword', example: 'a+b' }), 'a+b')
})

test('published menu and file request examples declare the backend query encoding', () => {
  const roleIDs = endpoint('GET', 'position/detail').parameters.find((parameter) => parameter.name === 'role_ids')
  assert.equal(roleIDs.queryEncoding, 'repeat')
  assert.deepEqual(queryPairs(roleIDs), [['role_ids', '2'], ['role_ids', '3']])
  for (const path of ['system/file/list', 'system/file/trash/list']) {
    const type = endpoint('GET', path).parameters.find((parameter) => parameter.name === 'file_type')
    assert.equal(type.queryEncoding, 'csv')
  }
})

test('array queries retain endpoint-specific serialization in the table and cURL', () => {
  const roleIds = { name: 'role_ids', example: [2, 3], queryEncoding: 'repeat' }
  const types = { name: 'file_type', example: [1, 2], queryEncoding: 'csv' }
  assert.equal(queryExample(roleIds), 'role_ids=2&role_ids=3')
  assert.deepEqual(queryPairs(roleIds), [['role_ids', '2'], ['role_ids', '3']])
  assert.equal(queryExample(types), '1,2')
  assert.deepEqual(queryPairs(types), [['file_type', '1,2']])
  assert.deepEqual(queryPairs({ name: 'file_type', example: [1, 2] }), [['file_type', '1,2']])
})
