import { test } from 'node:test'
import assert from 'node:assert/strict'
import { storeCandidate, merge } from '../saves.mjs'
const url = 'https://example.org/article#intro'
const original = {
  title: 'Original',
  date: 1,
  id: 'a',
  url,
  excerpt: 'legacy',
  note: 'first',
  folder: 'Science',
}
const other = {
  title: 'Next',
  date: 2,
  id: 'b',
  url,
  note: 'second',
  highlights: [{ text: 'new' }],
}
test('saving a duplicate needs a decision, preserves user edits and combines distinct highlights', async () => {
  const data = {}
  const db = {
    get: async () => structuredClone(data),
    set: async (patch) => Object.assign(data, patch),
  }
  await storeCandidate(db, original)
  assert.deepEqual(await storeCandidate(db, other), { existing: original })
  assert.deepEqual(data, { a: original })
  data.a.note = 'edited'
  await storeCandidate(db, other, 'a')
  assert.equal(data.a.note, 'edited\n\nsecond')
  assert.equal(data.a.excerpt, 'legacy')
  assert.equal(data.a.folder, 'Science')
  const next = merge(data.a, { ...other, highlights: [{ text: 'new' }, { text: 'other' }] })
  assert.equal(next.highlights.length, 2)
  await storeCandidate(db, other, 'separate')
  assert.equal(data.b.title, 'Next')
  await storeCandidate(db, { ...other, id: 'c', url: url + 'extra' })
  assert.ok(data.c)
})
test('different video moments on the same URL survive alongside old time links', () => {
  const video = 'https://www.youtube.com/watch?v=abcdefghijk&t='
  const updated = merge(
    { ...original, url: video + '57s' },
    { ...other, url: video + '20s', moments: [20] },
  )
  assert.deepEqual(updated.moments, [20, 57])
})
