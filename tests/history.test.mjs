import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sessions, forest, readRange, match } from '../history.mjs'
const url = 'https://example.org/gpu'
const start = new Date(2026, 0, 1, 10).getTime()
const rows = [0, 3, 5, 29].map((n, i) => ({
  visitTime: start + n * 60000,
  visitId: String(i + 1),
  referringVisitId: i ? '1' : '0',
}))
test('long gaps split sessions and visits are chronological', () => {
  assert.deepEqual(sessions([...rows].reverse()), [[rows[3]], rows.slice(0, 3)])
})
test('only observed referrals produce edges', () => {
  assert.equal(forest(rows)[0].children.length, 3)
  assert.equal(forest(rows.slice(1)).length, 3)
})
test('repeated visits and exclusive date bound', async () => {
  const api = {
    search: async () => [{ url, title: 'Tools' }, { url: 'chrome://history' }],
    getVisits: async () => rows,
  }
  const { groups } = await readRange(api, start, rows[3].visitTime, () => true)
  assert.equal(groups[0].length, 3)
  assert.ok(match(groups[0][0], 'GPU tools'))
  assert.ok(!match(groups[0][0], 'cpu'))
})

test('hide chained reloads while keeping the actual ancestor and activity time', () => {
  const input = rows.map((r, i) => ({
    ...r,
    visitTime: start + i * 600000,
    transition: i === 1 || i === 2 ? 'reload' : 'link',
    referringVisitId: String(i),
  }))
  const [visible] = sessions(input)
  assert.deepEqual(
    visible.map((r) => r.visitId),
    ['1', '4'],
  )
  assert.equal(forest(visible)[0].children[0].r.visitId, '4')
  assert.deepEqual(sessions(input.slice(1, 3)), [])
  assert.equal(forest(sessions(input.slice(1))[0])[0].r.visitId, '4')
  assert.equal(input[3].referringVisitId, '3')
})

import { walk } from '../history.mjs'
test('long branches retain depth and parent context without recursive traversal', () => {
  const chain = Array.from({ length: 3000 }, (_, i) => ({
    visitId: String(i + 1),
    referringVisitId: String(i),
  }))
  const order = Array.from(walk(forest(chain)))
  assert.equal(order.length, 3000)
  assert.equal(order.at(-1).depth, 2999)
  assert.equal(order.at(-1).parent.r.visitId, '2999')
})

test('a new tab with no referring visit never attaches to the nearest visit', () => {
  const first = { visitId: '2', referringVisitId: '0', url: 'https://example.test' }
  assert.equal(forest([first, { ...first, visitId: '3', transition: 'link' }]).length, 2)
})
