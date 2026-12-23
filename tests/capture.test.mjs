import test from 'node:test'
import assert from 'node:assert/strict'
import { capturePage, summary } from '../capture.mjs'
import { validRecord } from '../backup.mjs'
const page = { id: 'a', date: 1, url: 'https://example.org', title: 'Page' }
test('description, deliberate selection and unknown legacy text remain distinct', async () => {
  const capture = (selection) =>
    capturePage(
      {
        scripting: { executeScript: async () => [{ result: { selection, description: 'Intro' } }] },
      },
      page,
    )
  const description = await capture('')
  assert.ok(!description.highlights)
  assert.equal(summary(description), 'Page description · Intro')
  const both = await capture('Quote')
  assert.equal(summary(both), 'Highlight · Quote')
  assert.ok(validRecord({ ...page, ...both }))
  assert.equal(summary({ excerpt: 'v0.4 text' }), 'Saved excerpt · v0.4 text')
  assert.ok(!validRecord({ ...page, highlights: [{ text: 3 }] }))
})

import { linkTitle } from '../capture.mjs'
test('link titles prefer actual text, with a readable fallback on restricted pages', async () => {
  const url = 'https://www.example.org/blog/first-post?token=abc'
  assert.equal(await linkTitle({}, 1, 0, url), 'first post · example.org')
  assert.equal(
    await linkTitle(
      { scripting: { executeScript: async () => [{ result: 'Read me' }] } },
      1,
      0,
      url,
    ),
    'Read me',
  )
})
