import test from 'node:test'
import assert from 'node:assert/strict'
import { capturePage, summary, readPage } from '../capture.mjs'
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

test('iframe highlights keep both web addresses and reject invalid imported frame URLs', async () => {
  const frameUrl = 'https://reader.test/'
  const data = await capturePage(
    { scripting: { executeScript: async () => [{ result: { selection: 'words', frameUrl } }] } },
    page,
  )
  assert.equal(data.url, page.url)
  assert.equal(data.highlights[0].frameUrl, frameUrl)
  assert.ok(validRecord({ ...page, ...data }))
  assert.ok(!validRecord({ ...page, highlights: [{ text: 'bad', frameUrl: 'data:,hi' }] }))
})

import { runInNewContext } from 'node:vm'
test('ad seconds are omitted, content seconds recorded, missing player is safe', () => {
  const location = { href: 'https://www.youtube.com/watch?v=abcdefghijk' }
  const run = (player) =>
    runInNewContext('(' + readPage.toString() + ')()', {
      URL,
      location,
      document: {
        querySelector: (s) => (s === '#movie_player' ? player : null),
        getSelection: () => '',
      },
    }).seconds
  const player = {
    closest: () => null,
    matches: () => false,
    querySelector: (s) => (s.startsWith('video') ? { currentTime: 156.9 } : null),
  }
  assert.equal(run(player), 156)
  assert.equal(run({ ...player, matches: () => true }), 0)
  assert.equal(run(null), 0)
})
