import assert from 'node:assert/strict'
import test from 'node:test'
import { searchGuides, useGuideSearch } from '../src/guide-search.js'

const guides = [{ id: 'auth', title: '权限配置', shortTitle: '接口与角色', category: '核心教程' }]
const markdown = '# 指南\n\n## 概览\n\n这里是说明。\n\n## 登录\n\nJWT Access Token 确认身份。\n'

test('正文关键词提供摘要及对应章节位置，不局限于标题', () => {
  const [result] = searchGuides(guides, { auth: markdown }, 'jwt')
  assert.equal(result.id, 'auth')
  assert.match(result.snippet, /JWT Access Token/)
  assert.equal(result.hash, '#section-2')
  assert.equal(searchGuides(guides, { auth: markdown }, '不存在').length, 0)
  assert.equal(searchGuides(guides, {}, '角色')[0].id, 'auth')
  assert.deepEqual(searchGuides(guides, { auth: markdown }, '角色'), [{ ...guides[0], snippet: guides[0].shortTitle, hash: '' }])
  assert.match(searchGuides(guides, { auth: '## 配置\n使用 `jwt.secret_key` 签发 JWT。' }, 'secret_key')[0].snippet, /jwt\.secret_key/)
  assert.deepEqual(searchGuides(guides, {}, '  '), guides)
})

test('命中标题时定位当前章节，代码块中的井号不改变章节序号', () => {
  assert.equal(searchGuides(guides, { auth: markdown }, '登录')[0].hash, '#section-2')
  const withCode = '## 第一节\n```text\n## 不是章节\n```\n## 第二节\nJWT\n'
  assert.equal(searchGuides(guides, { auth: withCode }, 'JWT')[0].hash, '#section-2')
})

test('索引并发只加载一次，失败后只重试未取得的正文', async () => {
  let calls = 0, retries = 0
  const state = useGuideSearch({
    auth: async () => { calls++; return { default: markdown } },
    failed: async () => { if (++retries === 1) throw new Error('network'); return { default: 'retried body' } },
  })
  assert.deepEqual(state.contents.value, {})
  await Promise.all([state.load(), state.load()])
  assert.equal(calls, 1)
  assert.equal(state.error.value, true)
  await state.load()
  assert.equal(calls, 1)
  assert.equal(retries, 2)
  assert.equal(state.contents.value.failed, 'retried body')
  assert.equal(state.error.value, false)
  assert.equal(state.loading.value, false)
})

test('离开页面后迟到的搜索索引不再修改状态', async () => {
  let resolve
  const state = useGuideSearch({ auth: () => new Promise((yes) => { resolve = yes }) })
  const pending = state.load()
  state.dispose()
  resolve({ default: markdown })
  await pending
  assert.deepEqual(state.contents.value, {})
})
