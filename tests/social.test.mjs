import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
const preview = vm.runInNewContext(
  fs.readFileSync(new URL('../social.js', import.meta.url), 'utf8') + ';previewURL',
  { URL },
)
test('YouTube timestamps, short links and Shorts resolve to the same thumbnail', () => {
  for (const url of [
    'https://youtu.be/12345678901',
    'https://youtube.com/shorts/12345678901',
    'https://www.youtube.com/watch?v=12345678901&t=5',
  ])
    assert.equal(preview(url), 'https://i.ytimg.com/vi/12345678901/mqdefault.jpg')
})
test('only accepts HTTPS images matching the source network', () => {
  const url = 'https://x.com/test/status/1'
  assert.equal(preview(url, 'https://pbs.twimg.com/image'), 'https://pbs.twimg.com/image')
  for (const image of [
    'http://pbs.twimg.com/image',
    'https://pbs.twimg.com.example.com/image',
    'https://i.redd.it/a',
    'data:text/html,hi',
    undefined,
  ])
    assert.equal(preview(url, image), '')
  assert.equal(preview('https://notyoutube.com/watch?v=12345678901'), '')
})
