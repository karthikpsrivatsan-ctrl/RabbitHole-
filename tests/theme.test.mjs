import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

function start(saved, dark) {
  const events = {}
  const root = { dataset: {} }
  const control = {
    options: [],
    add(option) {
      this.options.push(option)
    },
    get selectedOptions() {
      return this.options.filter((x) => x.value === this.value)
    },
  }
  const env = {
    matchMedia: () => ({
      get matches() {
        return dark
      },
      addEventListener: (_, fn) => (events.change = fn),
    }),
    addEventListener: (name, fn) => (events[name] = fn),
    localStorage: {
      getItem: () => saved,
      setItem: (key, value) => {
        assert.equal(key, 'appearance')
        saved = value
      },
    },
    document: {
      documentElement: root,
      addEventListener: (name, fn) => (events[name] = fn),
      querySelector: () => ({ append() {} }),
      createElement: (tag) =>
        tag === 'select'
          ? control
          : {
              append(el) {
                el.parentElement = this
              },
            },
    },
    Option: function (text, value) {
      Object.assign(this, { text, value })
    },
  }
  control.setAttribute = () => {}
  runInNewContext(readFileSync(new URL('../theme.js', import.meta.url), 'utf8'), env)
  const first = root.dataset.theme
  events.DOMContentLoaded()
  return {
    first,
    theme: () => root.dataset.theme,
    os(value) {
      dark = value
      events.change()
    },
    pick(value) {
      control.value = value
      control.onchange()
      return saved
    },
    external(value) {
      saved = value
      events.storage({ key: 'appearance' })
    },
  }
}

test('System tracks the OS immediately and after changes', () => {
  const screen = start(undefined, true)
  assert.equal(screen.first, 'dark')
  screen.os(false)
  assert.equal(screen.theme(), 'light')
})
test('manual selection persists and ignores OS changes until System is selected', () => {
  const screen = start('dark', false)
  assert.equal(screen.first, 'dark')
  assert.equal(screen.pick('light'), 'light')
  screen.os(true)
  assert.equal(screen.theme(), 'light')
  screen.pick('system')
  assert.equal(screen.theme(), 'dark')
})
test('another page can change the theme and invalid preferences fall back to System', () => {
  const screen = start('light', false)
  screen.external('dark')
  assert.equal(screen.theme(), 'dark')
  screen.external('invalid')
  assert.equal(screen.theme(), 'light')
})
