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

test('16 tabs require confirmation before opening, 15 do not', async () => {
  const group = (n) => ({ tabs: Array(n).fill(page) })
  assert.ok((await restoreTabs({}, group(16), () => false)).cancelled)
  let calls = 0
  const result = await restoreTabs(
    {
      tabs: {
        create: async () => ({ id: ++calls }),
        group: async () => {
          throw Error('denied')
        },
      },
    },
    group(15),
    assert.fail,
  )
  assert.equal(result.opened, 15)
  assert.match(result.message, /Grouping failed/)
})
test('only successful tab IDs are grouped and failed indices are reported', async () => {
  let i = 0,
    grouped
  const api = {
    tabs: {
      create: async () => {
        if (++i === 2) throw Error('closed')
        return { id: i }
      },
      group: async (data) => {
        grouped = data.tabIds
      },
    },
    tabGroups: { update: async () => {} },
  }
  const result = await restoreTabs(api, { tabs: [page, page, page] })
  assert.deepEqual(grouped, [1, 3])
  assert.equal(result.failed[0].index, 1)
  assert.match(result.message, /2 of 3/)
})

test('undo respects the deadline and never overwrites a replacement', async () => {
  const db = memory()
  let now = 1
  await saveRecord(db, page)
  const undo = await deleteRecord(db, page, () => now)
  now += 9999
  await undo()
  assert.deepEqual(db.data.old1, page)
  const second = await deleteRecord(db, page, () => now)
  await saveRecord(db, { ...page, title: 'Later' })
  await assert.rejects(second(), /already/)
  await db.remove(page.id)
  now += 10000
  await assert.rejects(second(), /expired/)
  await assert.rejects(deleteRecord(db, page), /changed/)
})
