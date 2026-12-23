import { saveWithReview } from './duplicate.mjs'
import { restoreTabs } from './actions.mjs'
import { readRange, match, forest, walk } from './history.mjs'
let mapMode = false
function icon(b, name, path) {
  b.className = 'map-action'
  b.title = name
  b.setAttribute('aria-label', name)
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const shape = document.createElementNS(ns, 'path')
  shape.setAttribute('d', path)
  svg.append(shape)
  b.replaceChildren(svg)
}
function renderMap(map, roots) {
  const containers = new Map()
  for (const { node, parent, depth } of walk(roots)) {
    const wrap = make('div', '', 'branch')
    const card = row(node.r)
    icon(card.querySelector('button'), 'Save ' + node.r.title, 'M6 3h12v18l-6-4-6 4Z')
    wrap.append(card)
    const container = parent ? containers.get(parent) : map
    container.append(wrap)
    if (depth > 4) {
      const context = make(
        'small',
        'Level ' + (depth + 1) + ' · From ' + parent.r.title,
        'parent-label',
      )
      context.title = context.textContent
      card.querySelector('div').append(context)
    }
    if (node.children.length) {
      const children = make('div', '', depth < 4 ? 'children indent' : 'children')
      containers.set(node, children)
      const toggle = button('−', () => {
        children.hidden = !children.hidden
        toggle.title = (children.hidden ? 'Expand ' : 'Collapse ') + node.r.title
        toggle.setAttribute('aria-label', toggle.title)
        toggle.setAttribute('aria-expanded', String(!children.hidden))
      })
      icon(toggle, 'Collapse ' + node.r.title, 'M6 9l6 6 6-6')
      toggle.setAttribute('aria-expanded', 'true')
      const reviewButton = button('Review branch', () =>
        review(Array.from(walk([node]), (entry) => entry.node.r)),
      )
      icon(reviewButton, 'Review branch · ' + node.r.title, 'M4 4h10v10H4z M18 9h2v11H9v-2')
      card.prepend(toggle)
      card.append(reviewButton)
      wrap.append(children)
    }
  }
}
const $ = (id) => document.getElementById(id)
const permission = { permissions: ['history'] }
const modal = document.querySelector('dialog')
let groups = [],
  current,
  token = 0
function make(tag, text = '', cls = '') {
  const x = document.createElement(tag)
  x.textContent = text
  x.className = cls
  return x
}
function button(text, fn) {
  const b = make('button', text)
  b.onclick = fn
  return b
}
function dateValue(offset) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
$('start').value = dateValue(-6)
$('end').value = dateValue(0)
function reset() {
  token++
  groups = []
  current = null
  modal.close()
  $('choices').replaceChildren()
  $('body').replaceChildren()
  $('q').value = ''
  $('panel').hidden = $('forget').hidden = true
  $('gate').hidden = false
}
async function refresh() {
  const key = ++token
  $('gate').hidden = true
  $('panel').hidden = $('forget').hidden = false
  $('error').textContent = ''
  groups = []
  current = null
  $('body').replaceChildren()
  const from = new Date($('start').value + 'T00:00:00')
  const to = new Date($('end').value + 'T00:00:00')
  to.setDate(to.getDate() + 1)
  if (!(from < to)) return ($('status').textContent = 'Choose a valid date range.')
  $('status').textContent = 'Looking up visits…'
  try {
    const result = await readRange(chrome.history, +from, +to, () => token === key)
    if (key !== token) return
    groups = result.groups
    $('status').textContent = result.limited
      ? 'Showing up to 1,000 URLs. Narrow the dates for more.'
      : 'Estimated sessions · A new day or 20 minutes of inactivity starts a new session.'
    draw()
  } catch (e) {
    if (key === token) $('status').textContent = e.message
  }
}
$('allow').onclick = async () => {
  if (await chrome.permissions.request(permission)) refresh()
  else $('error').textContent = 'History remains disconnected. Your library still works.'
}
$('forget').onclick = async () => {
  await chrome.permissions.remove(permission)
  reset()
}
chrome.permissions.onRemoved.addListener((p) => {
  if (p.permissions?.includes('history')) reset()
})
$('refresh').onclick = refresh
$('back').onclick = $('q').oninput = () => {
  current = null
  draw()
}
const clock = (r) =>
  new Date(r.visitTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const day = (r) =>
  new Date(r.visitTime).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
const site = (r) => new URL(r.url).hostname
const matches = (r) => match(r, $('q').value)
function draw(page = 0) {
  const root = $('body')
  root.replaceChildren()
  $('back').hidden = !current
  if (current) {
    const bar = make('section', '', 'toolbar')
    bar.append(
      make('h2', day(current[0]) + ' · ' + clock(current[0]) + ' – ' + clock(current.at(-1))),
      button('Review ' + current.length + ' visits', () => review(current)),
    )
    root.append(bar)
    const controls = make('div')
    for (const name of ['Timeline', 'Journey map']) {
      const b = button(name, () => {
        mapMode = name === 'Journey map'
        draw()
      })
      b.setAttribute('aria-pressed', String(mapMode === (name === 'Journey map')))
      controls.append(b)
    }
    root.append(controls)
    if (mapMode) {
      root.append(
        make(
          'p',
          'Lines follow recorded referrals. Chrome may omit the parent when you open a link in a new tab. Visits with no parent in this session appear separately.',
        ),
      )
      const map = make('div', '', 'map')
      renderMap(map, forest(current))
      root.append(map)
    } else {
      const timeline = make('div', '', 'timeline')
      for (const r of current) timeline.append(row(r))
      root.append(timeline)
    }
    return
  }
  const filtered = groups.filter((g) => g.some(matches))
  if (!filtered.length)
    root.append(make('p', 'No visits found. Try fewer words or a different date range.'))
  for (const g of filtered.slice(page * 10, page * 10 + 10)) {
    const row = make('div', '', 'row'),
      info = make('div')
    info.append(
      make('h3', g.find(matches).title),
      make(
        'small',
        day(g[0]) + ' · ' + clock(g[0]) + ' – ' + clock(g.at(-1)) + ' · ' + g.length + ' visits',
      ),
    )
    row.append(
      info,
      button('Explore →', () => {
        current = g
        draw()
      }),
    )
    root.append(row)
  }
  if (page) root.append(button('← Newer', () => draw(page - 1)))
  if (filtered.length > (page + 1) * 10) root.append(button('Older →', () => draw(page + 1)))
}
async function save(data, b) {
  try {
    const id = crypto.randomUUID()
    if (!(await saveWithReview({ id, date: Date.now(), ...data }))) return
    if (b.classList.contains('map-action')) icon(b, 'Saved', 'M4 12l5 5 11-11')
    else b.textContent = 'Saved ✓'
    b.disabled = true
  } catch (e) {
    if (b.classList.contains('map-action')) {
      b.title = e.message
      $('status').textContent = e.message
    } else b.textContent = e.message
  }
}
function row(r) {
  const box = make('div', '', 'row' + ($('q').value.trim() && matches(r) ? ' hit' : ''))
  const info = make('div'),
    link = make('a', r.title + ' ↗')
  link.href = r.url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.prepend(siteIcon(r.url))
  info.append(link, make('small', site(r)))
  const b = button('Save', () => save({ title: r.title, url: r.url }, b))
  box.append(make('time', clock(r)), info, b)
  return box
}
$('close').onclick = () => modal.close()
function review(rows) {
  const entries = [...new Map(rows.map(({ url, title }) => [url, { url, title }])).values()]
  const checks = entries.map(({ title, url }) => {
    const c = make('input')
    c.type = 'checkbox'
    c.checked = entries.length <= 12
    const label = make('label')
    label.append(c, ' ' + title + ' · ' + new URL(url).hostname)
    return label
  })
  $('choices').replaceChildren(...checks)
  $('warning').textContent = 'Duplicate URLs combined.'
  const name = 'Trail · ' + day(rows[0]) + ' ' + clock(rows[0])
  for (const key of ['restore', 'snapshot']) {
    const b = $(key)
    b.disabled = false
    b.textContent = key === 'restore' ? 'Restore selected' : 'Save session'
    b.onclick = async () => {
      const tabs = entries.filter((_, i) => checks[i].firstChild.checked)
      if (!tabs.length) return ($('warning').textContent = 'Select a page first.')
      if (key === 'snapshot') return save({ title: name, tabs }, b)
      b.disabled = true
      try {
        const result = await restoreTabs(chrome, { tabs, title: name })
        if (result.cancelled) return
        if (result.message) {
          checks.forEach((label, i) => {
            if (tabs.includes(entries[i]))
              label.firstChild.checked = result.failed.some((f) => tabs[f.index] === entries[i])
          })
          $('warning').textContent = result.message
        } else modal.close()
      } catch (e) {
        $('warning').textContent = e.message
      } finally {
        b.disabled = false
      }
    }
  }
  modal.showModal()
}
if (await chrome.permissions.contains(permission)) refresh()
