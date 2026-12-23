import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validRecord, parseBackup, planImport, importNew } from '../backup.mjs'
import { exportJSON } from '../actions.mjs'
const a = { title: 'A', url: 'https://a.test', id: 'alpha', date: 2, excerpt: 'old text' }
const b = { title: 'Session', id: 'beta', date: 1, tabs: [{ url: a.url }] }
test('raw legacy and current backups round trip with IDs, dates and nested tabs', async () => {
  for (const json of [JSON.stringify([a, b]), exportJSON([a, b])]) {
    const store = {}
    const db = { get: async () => store, set: async (patch) => Object.assign(store, patch) }
    const records = parseBackup(json)
    await importNew(db, records)
    assert.deepEqual(store, { alpha: a, beta: b })
    assert.equal((await importNew(db, records)).same, 2)
  }
})
test('invalid records and repeated IDs never enter a merge', () => {
  assert.throws(() => parseBackup('{'))
  assert.throws(() => parseBackup('{"app":"RabbitHole","schemaVersion":5,"items":[]}'))
  for (const x of [
    null,
    {},
    { ...a, id: '__proto__' },
    { ...a, note: [] },
    { ...a, image: 'https://unrelated.test/photo' },
    { ...a, date: 'today' },
    { ...b, tabs: [] },
    { ...b, color: 'taupe' },
  ])
    assert.equal(validRecord(x), false)
  for (const url of [
    'javascript:print()',
    'file:///x',
    'data:,',
    'chrome://history',
    'https://',
    'https://a:b@c.test',
  ]) {
    assert.ok(!validRecord({ ...a, url }))
    assert.ok(!validRecord({ ...b, tabs: [...b.tabs, { url }] }))
  }
  assert.deepEqual(planImport([a, a, b], {}).added, [b])
})
test('a concurrent edit between preview and confirmation stays intact', async () => {
  const plan = planImport([a], {})
  const result = await importNew(
    { get: async () => ({ alpha: { ...a, note: 'changed' } }), set: assert.fail },
    plan.added,
  )
  assert.equal(result.conflicts.length, 1)
  await assert.rejects(
    importNew(
      {
        get: async () => ({}),
        set: async () => {
          throw Error('quota')
        },
      },
      [a],
    ),
    /quota/,
  )
})
