import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { reviewTabs } from '../permissions.mjs'
test('tab URLs are optional and refusal leaves other tabs untouched', async () => {
  const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url)))
  assert.ok(
    !manifest.permissions.includes('tabs') &&
      manifest.optional_permissions.includes('tabs') &&
      manifest.permissions.includes('activeTab'),
  )
  assert.equal(
    await reviewTabs(
      { permissions: { request: async () => false }, tabs: { query: assert.fail } },
      4,
    ),
    null,
  )
})
test('only web tabs from the requested window are offered', async () => {
  const api = {
    permissions: { request: async ({ permissions }) => permissions[0] === 'tabs' },
    tabs: {
      query: async (query) => {
        assert.deepEqual(query, { windowId: 4 })
        return [{ url: 'chrome://history' }, { url: 'https://example.org' }]
      },
    },
  }
  assert.deepEqual(await reviewTabs(api, 4), [{ url: 'https://example.org' }])
})
