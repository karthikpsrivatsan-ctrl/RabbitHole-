import { saveWithReview } from './duplicate.mjs'
import { capturePage, summary, linkLabel } from './capture.mjs'
import { capturePreview } from './social.js'
import { reviewTabs } from './permissions.mjs'
const $ = (id) => document.getElementById(id)
const db = chrome.storage.local
$('open').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('library.html') })
let active,
  items = [],
  group,
  clip = '',
  pageData = {}
async function init() {
  $('save').disabled = true
  ;[active] = await chrome.tabs.query({ currentWindow: true, active: true })
  const supported = /^https?:\/\//i.test(active?.url)
  $('mode').options[0].disabled = !supported
  if (active.groupId >= 0) {
    group = await chrome.tabGroups.get(active.groupId)
    $('mode').add(new Option('Current tab group', 'group'))
  }
  const saved = Object.values(await db.get())
  const welcome = $('welcome')
  welcome.open = !saved.length && !localStorage.guideSeen
  $('dismiss').onclick = () => {
    welcome.open = false
    localStorage.guideSeen = '1'
  }
  welcome.ontoggle = () => {
    if (!welcome.open) localStorage.guideSeen = '1'
  }
  chrome.commands
    ?.getAll()
    .then((commands) => {
      $('shortcut').textContent =
        commands.find((c) => c.name === 'quick-save')?.shortcut ||
        'a shortcut set at chrome://extensions/shortcuts'
    })
    .catch(() => {})
  for (const f of new Set(saved.map((x) => x.folder).filter(Boolean)))
    $('folders').append(new Option(f))
  if (supported) {
    pageData = await capturePage(chrome, active)
    clip =
      (pageData.moments ? 'At ' + pageData.moments[0] + 's · ' : '') +
      (pageData.highlights || pageData.description ? summary(pageData) : '')
  }
  if (!supported) $('mode').value = 'link'
  $('mode').onchange = render
  render()
}
function render() {
  const m = $('mode').value
  const snapshot = ['window', 'group'].includes(m)
  $('permission').hidden = !snapshot
  $('save').disabled = snapshot
  $('status').textContent = ''
  $('title').value =
    m === 'page'
      ? active.title
      : m === 'window'
        ? 'Window · ' + new Date().toLocaleDateString()
        : m === 'group'
          ? group.title || 'Tab group'
          : ''
  $('title').required = m !== 'link'
  $('url').hidden = m !== 'link'
  $('url').disabled = m !== 'link'
  $('excerpt').textContent = m === 'page' ? clip : ''
  $('tabs').replaceChildren()
}
$('reviewTabs').onclick = async () => {
  const m = $('mode').value
  if (!['window', 'group'].includes(m)) return
  $('reviewTabs').disabled = true
  try {
    const result = await reviewTabs(chrome, active.windowId)
    if ($('mode').value !== m) return
    if (!result) {
      $('status').textContent = 'Tab access declined. You can still save a page or link.'
      return
    }
    items = result
    $('tabs').replaceChildren()
    for (const t of items.filter((t) => m === 'window' || t.groupId === group.id)) {
      const label = document.createElement('label'),
        c = document.createElement('input')
      c.type = 'checkbox'
      c.checked = true
      c.value = t.id
      label.append(c, ' ' + t.title)
      $('tabs').append(label)
    }
    if (!$('tabs').children.length) {
      $('status').textContent = 'No web tabs available.'
      return
    }
    $('permission').hidden = true
    $('save').disabled = false
  } catch (e) {
    $('status').textContent = e.message
  } finally {
    $('reviewTabs').disabled = false
  }
}
$('capture').onsubmit = async (e) => {
  e.preventDefault()
  const m = $('mode').value,
    id = crypto.randomUUID()
  const item = {
    id,
    title: $('title').value.trim(),
    note: $('note').value.trim(),
    folder: $('folder').value.trim(),
    date: Date.now(),
  }
  if (m === 'page' || m === 'link') {
    item.url = m === 'page' ? pageData.url : $('url').value
    if (!/^https?:\/\//i.test(item.url)) return ($('status').textContent = 'Enter a web link.')
    item.title ||= linkLabel(item.url)
    if (m === 'page') Object.assign(item, pageData)
  } else {
    item.tabs = [...document.querySelectorAll(':checked')]
      .filter((c) => c.type === 'checkbox')
      .map((c) => {
        const { url, title } = items.find((t) => t.id === +c.value)
        return { url, title }
      })
    if (!item.tabs.length) return ($('status').textContent = 'Select at least one web tab.')
    if (m === 'group') item.color = group.color
  }
  $('save').disabled = true
  if (m === 'page') item.image = await capturePreview(active.id, item.url)
  try {
    if (!(await saveWithReview(item))) {
      $('status').textContent = 'Cancelled.'
      $('save').disabled = false
      return
    }
    $('status').textContent = 'Saved to this device.'
    setTimeout(() => window.close(), 750)
  } catch (err) {
    $('status').textContent = err.message
    $('save').disabled = false
  }
}
init().catch((e) => ($('status').textContent = e.message))
