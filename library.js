import { summary } from './capture.mjs'
import { previewURL } from './social.js'
import { writeLock, editRecord, deleteRecord, exportJSON, restoreTabs } from './actions.mjs'
const $ = (id) => document.getElementById(id),
  db = chrome.storage.local,
  dialog = document.querySelector('dialog')
let items = [],
  all = false,
  page = 0,
  view = localStorage.view || 'Summary'
function el(tag, s = '', cls = '') {
  const x = document.createElement(tag)
  x.textContent = s
  x.className = cls
  return x
}
function btn(s, fn) {
  const b = el('button', s)
  b.onclick = fn
  return b
}
const domain = (x) =>
  x.tabs ? x.tabs.length + ' tabs' : new URL(x.url).hostname.replace(/^www\./, '')
async function load() {
  items = Object.values(await db.get()).sort((a, b) => b.date - a.date)
  const prev = $('collection').value
  $('collection').replaceChildren(new Option('All collections', ''))
  for (const f of new Set(items.map((x) => x.folder).filter(Boolean)))
    $('collection').add(new Option(f, f))
  $('collection').value = prev
  draw()
}
function draw() {
  const terms = $('q').value.toLowerCase().trim().split(/\s+/),
    f = $('collection').value
  const list = items.filter(
    (x) =>
      (!f || x.folder === f) &&
      terms.every((t) =>
        [
          x.url,
          x.title,
          x.note,
          x.excerpt,
          x.description,
          ...(x.highlights || []).flatMap((h) => [h.text, h.frameUrl]),
          ...(x.moments || []),
          x.folder,
          ...(x.tabs || []).flatMap((y) => [y.title, y.url]),
        ]
          .join(' ')
          .toLowerCase()
          .includes(t),
      ),
  )
  const recent = !all && !terms[0] && !f,
    n = recent ? 6 : 12
  page = Math.min(page, Math.max(0, Math.ceil(list.length / n) - 1))
  $('count').textContent = recent ? 'Recent saves' : list.length + ' saves'
  const root = $('results')
  root.className = view
  root.replaceChildren()
  $('views').replaceChildren(
    ...['Summary', 'Grid', 'Compact'].map((v) => {
      const b = btn(v, () => {
        view = localStorage.view = v
        draw()
      })
      b.setAttribute('aria-pressed', v === view)
      return b
    }),
  )
  if (!list.length)
    root.append(
      el(
        'p',
        items.length
          ? 'No matching saves.'
          : 'Highlight a passage on a webpage and right-click → Save to RabbitHole.',
      ),
    )
  for (const x of list.slice(page * n, page * n + n)) {
    const b = btn('', () => focusItem(x)),
      mark = el('i', x.tabs ? '▤' : domain(x)[0].toUpperCase(), 'tile')

    const info = el('div')
    info.append(
      el(
        'small',
        domain(x) +
          '   ·   ' +
          new Date(x.date).toLocaleDateString() +
          (x.folder ? '   /   ' + x.folder : ''),
      ),
      el('h3', x.title),
      el('span', summary(x), 'summary'),
    )
    if (x.url) info.firstChild.prepend(siteIcon(x.url))
    thumbnail(mark, x)
    b.append(mark, info)
    root.append(b)
  }
  const p = $('pages')
  p.replaceChildren()
  if (recent && list.length) p.append(btn('View all saves →', () => go(true)))
  if (page)
    p.append(
      btn('← Previous', () => {
        page--
        draw()
      }),
    )
  if (!recent && (page + 1) * n < list.length)
    p.append(
      btn('Next →', () => {
        page++
        draw()
      }),
    )
}
function go(a) {
  all = a
  page = 0
  $('q').value = ''
  $('collection').value = ''
  draw()
}
$('home').onclick = () => go(false)
$('archive').onclick = () => go(true)
$('q').oninput = $('collection').onchange = () => {
  page = 0
  draw()
}
window.onkeydown = (e) => {
  if (!document.querySelector('dialog[open]') && (e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault()
    $('q').focus()
  }
}
$('close').onclick = () => dialog.close()
function focusItem(x) {
  $('feedback').textContent = ''
  $('source').textContent = domain(x)
  if (x.url) document.getElementById('source').prepend(siteIcon(x.url))
  $('heading').textContent = x.title
  const content = $('text')
  content.replaceChildren()
  if (x.description) content.append(el('small', 'Page description'), el('p', x.description))
  if (x.excerpt)
    content.append(el('small', 'Saved excerpt · origin unknown'), el('blockquote', x.excerpt))
  if (x.highlights?.length) content.append(el('small', 'Your highlights'))
  for (const h of x.highlights || []) {
    content.append(el('blockquote', h.text))
    if (h.frameUrl)
      content.append(
        btn('Frame source · ' + new URL(h.frameUrl).hostname + ' ↗', () =>
          chrome.tabs.create({ url: h.frameUrl }),
        ),
      )
  }
  for (const seconds of x.moments || []) {
    const u = new URL(x.url)
    u.searchParams.set('t', seconds + 's')
    content.append(
      btn(
        'Open at ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') + ' ↗',
        () => chrome.tabs.create({ url: u.href }),
      ),
    )
  }
  $('memo').value = x.note || ''
  $('folder').value = x.folder || ''
  $('links').replaceChildren(
    ...(x.tabs || []).map((t) =>
      btn((t.title || t.url) + ' ↗', () => chrome.tabs.create({ url: t.url })),
    ),
  )
  $('update').onclick = async () => {
    const fields = { note: $('memo').value.trim(), folder: $('folder').value.trim() }
    try {
      await writeLock(() => editRecord(db, x, fields))
      dialog.close()
    } catch (e) {
      $('feedback').textContent = e.message
    }
  }
  $('delete').onclick = async () => {
    try {
      const undo = await writeLock(() => deleteRecord(db, x))
      dialog.close()
      const notice = el('div', '', 'notice')
      const label = el('span', 'Deleted ' + (x.title || 'save'))
      const restore = btn('Undo', async () => {
        restore.disabled = true
        try {
          await writeLock(undo)
          notice.remove()
        } catch (e) {
          label.textContent = e.message
          restore.disabled = false
        }
      })
      restore.className = 'undo'
      notice.append(label, restore)
      $('notices').append(notice)
      setTimeout(() => notice.remove(), 10000)
    } catch (e) {
      $('feedback').textContent = e.message
    }
  }
  $('original').textContent = x.tabs ? 'Restore as new tab group ↗' : 'Open original ↗'
  $('original').onclick = async () => {
    const b = $('original')
    b.disabled = true
    try {
      if (!x.tabs) return await chrome.tabs.create({ url: x.url })
      const result = await restoreTabs(chrome, x)
      if (result.cancelled) return
      if (result.message) {
        $('feedback').textContent = result.message
        return
      }
      dialog.close()
    } catch (e) {
      $('feedback').textContent = e.message
    } finally {
      b.disabled = false
    }
  }
  dialog.showModal()
}
$('export').onclick = () => {
  const a = el('a')
  a.href = URL.createObjectURL(new Blob([exportJSON(items)], { type: 'application/json' }))
  a.download = 'RabbitHole.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
chrome.storage.onChanged.addListener(load)
load()
function toggleLabel() {
  $('previews').textContent = 'Thumbnails · ' + (localStorage.thumbs === 'yes' ? 'On' : 'Off')
}
toggleLabel()
$('previews').onclick = () => {
  const enabled = localStorage.thumbs === 'yes'
  if (
    !enabled &&
    !confirm(
      'Load social previews from platform image servers? They can see your IP and requested images. Compact view stays text-only with site icons.',
    )
  )
    return
  localStorage.thumbs = enabled ? 'no' : 'yes'
  toggleLabel()
  draw()
}
function thumbnail(mark, x) {
  if (view === 'Compact' || !x.url || localStorage.thumbs !== 'yes') return
  const src = previewURL(x.url, x.image)
  if (!src) return
  const img = new Image()
  img.alt = ''
  img.referrerPolicy = 'no-referrer'
  img.onload = () => {
    if (img.naturalWidth > 48) mark.replaceChildren(img)
  }
  img.src = src
}
