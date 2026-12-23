import test from 'node:test'
import assert from 'node:assert/strict'
import { saveRecord, deleteRecord, exportJSON, restoreTabs } from '../actions.mjs'
export function memory() {
  const data = {}
  return {
    data,
    get: async () => structuredClone(data),
    set: async (patch) => Object.assign(data, structuredClone(patch)),
    remove: async (id) => delete data[id],
  }
}
const page = {
  id: 'old1',
  title: 'GPU',
  url: 'https://example.org',
  date: 100,
  excerpt: 'Old clip',
}
test('save and export preserve old records and deletion is scoped to an ID', async () => {
  const db = memory()
  await saveRecord(db, page)
  await saveRecord(db, { ...page, id: 'old2' })
  const exported = JSON.parse(exportJSON(Object.values(db.data)))
  assert.deepEqual((exported.items || exported)[0], page)
  await deleteRecord(db, page)
  assert.deepEqual(Object.keys(db.data), ['old2'])
})
test('session restoration opens ordered background tabs as a single group', async () => {
  const log = []
  const api = {
    tabs: {
      create: async (data) => ({ id: log.push(data) }),
      group: async (data) => log.push(data),
    },
    tabGroups: { update: async (id, data) => log.push([id, data]) },
  }
  await restoreTabs(api, { title: 'Research', tabs: [page, page] })
  assert.deepEqual(log, [
    { url: page.url, active: false },
    { url: page.url, active: false },
    { tabIds: [1, 2] },
    [3, { title: 'Research', color: 'purple' }],
  ])
})
