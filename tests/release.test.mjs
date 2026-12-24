import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const file = (name) => readFileSync(new URL('../' + name, import.meta.url))
const manifest = JSON.parse(file('manifest.json'))

test('the extension and toolbar icons have the expected PNG dimensions', () => {
  assert.deepEqual(manifest.action.default_icon, manifest.icons)
  for (const size of [16, 32, 48, 128]) {
    const data = file(manifest.icons[size])
    assert.equal(data.toString('ascii', 1, 4), 'PNG')
    assert.equal(data.readUInt32BE(16), size)
    assert.equal(data.readUInt32BE(20), size)
  }
})

test('quick save is registered and release documentation matches the manifest', () => {
  const readme = file('README.md').toString()
  assert.ok(readme.startsWith('# RabbitHole\n\n' + manifest.description))
  assert.ok(readme.includes('v' + manifest.version))
  assert.ok(readme.includes(manifest.commands['quick-save'].suggested_key.default))
})
