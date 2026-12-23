import { capturePreview } from './social.js'
import { reviewTabs } from './permissions.mjs'
const $ = (id) => document.getElementById(id)
const db = chrome.storage.local
$('open').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('library.html') })
let active,
  items = [],
  group,
  clip = '',
  video = ''
async function init() {
  $('save').disabled = true
  ;[active] = await chrome.tabs.query({ currentWindow: true, active: true })
  const supported = /^https?:\/\//i.test(active?.url)
  $('mode').options[0].disabled = !supported
  if (active.groupId >= 0) {
    group = await chrome.tabGroups.get(active.groupId)
    $('mode').add(new Option('Current tab group', 'group'))
  }
  for (const f of new Set(
    Object.values(await db.get())
      .map((x) => x.folder)
      .filter(Boolean),
  ))
    $('folders').append(new Option(f))
  if (supported)
    try {
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: active.id },
        func: () => {
          const get = (s) => document.querySelector(s)?.content
          return [
            String(getSelection()).trim().slice(0, 8000) ||
              get('meta[property="og:description"]') ||
              get('meta[name="description"]') ||
              document.querySelector('article p')?.innerText.slice(0, 600) ||
              '',
            Math.floor(document.querySelector('video')?.currentTime || 0),
          ]
        },
      })
      clip = result[0]
      if (
        result[1] &&
        /^(www\.|m\.)?youtube\.com$/.test(new URL(active.url).hostname) &&
        new URL(active.url).pathname === '/watch'
      ) {
        const u = new URL(active.url)
        u.searchParams.set('t', result[1] + 's')
        video = u.href
        clip = 'At ' + result[1] + 's · ' + clip
      }
    } catch {}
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
    item.url = m === 'page' ? video || active.url : $('url').value
    if (!/^https?:\/\//i.test(item.url)) return ($('status').textContent = 'Enter a web link.')
    item.title ||= new URL(item.url).hostname
    item.excerpt = m === 'page' ? clip : ''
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
    await db.set({ [id]: item })
    $('status').textContent = 'Saved to this device.'
    setTimeout(() => window.close(), 750)
  } catch (err) {
    $('status').textContent = err.message
    $('save').disabled = false
  }
}
init().catch((e) => ($('status').textContent = e.message))
