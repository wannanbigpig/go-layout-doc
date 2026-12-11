import assert from 'node:assert/strict'
import test from 'node:test'
import { upgradeLink, upgradeSnapshotHref } from '../src/upgrade-links.js'

const source = {
  repository: 'https://github.com/wannanbigpig/gin-layout',
  commit: 'verified-commit',
  backendVersion: '0.11.0',
  snapshot: 'snapshot-hash',
  upgradeResources: ['BUSINESS_TAGS.md', 'MIGRATE_COMMANDS.md'],
}

test('candidate upgrade links open the matching packaged resources and preserve anchors', () => {
  assert.equal(upgradeLink('../MIGRATE_COMMANDS.md#排查-dirty-状态', source), '/api-current/upgrade-resources/snapshot-hash/MIGRATE_COMMANDS/#%E6%8E%92%E6%9F%A5-dirty-%E7%8A%B6%E6%80%81')
  assert.equal(upgradeLink('upgrades/0.11.0.md', source, '/docs/'), upgradeSnapshotHref(source.snapshot))
  assert.equal(upgradeLink('#same-page', source), '#same-page')
  assert.equal(upgradeLink('https://example.test/document', source), 'https://example.test/document')
})

test('release upgrade links follow the verified commit', () => {
  assert.equal(upgradeLink('../BUSINESS_TAGS.md', { ...source, upgradeResources: [] }), 'https://github.com/wannanbigpig/gin-layout/blob/verified-commit/docs/BUSINESS_TAGS.md')
})
