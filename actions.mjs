import { webURL } from './backup.mjs'
export function writeLock(fn) {
  return navigator.locks.request('rabbitHole-library', fn)
}

export function saveRecord(db, item) {
  return db.set({ [item.id]: item })
}

async function unchanged(db, item) {
  const current = (await db.get(item.id))[item.id]
  if (JSON.stringify(current) !== JSON.stringify(item))
    throw Error('This save changed. Reopen it to use the current version.')
}
export async function editRecord(db, item, fields) {
  await unchanged(db, item)
  await saveRecord(db, { ...item, ...fields })
}
export async function deleteRecord(db, item, clock = Date.now) {
  await unchanged(db, item)
  await db.remove(item.id)
  const deadline = clock() + 10000
  return async () => {
    if (clock() >= deadline) throw Error('Undo expired.')
    if (Object.hasOwn(await db.get(item.id), item.id))
      throw Error('Another save already uses this ID.')
    await saveRecord(db, item)
  }
}

export function exportJSON(items) {
  return JSON.stringify(
    { app: 'RabbitHole', schemaVersion: 1, exportedAt: new Date().toISOString(), items },
    null,
    2,
  )
}

export async function restoreTabs(api, item, approve = globalThis.confirm) {
  const total = item.tabs.length
  if (total > 15 && !approve('Open ' + total + ' tabs in a new group?')) return { cancelled: true }
  const tabIds = [],
    failed = []
  for (const [index, t] of item.tabs.entries()) {
    try {
      if (!webURL(t.url)) throw Error('Invalid web address')
      const tab = await api.tabs.create({ url: t.url, active: false })
      if (!Number.isInteger(tab.id)) throw Error('Tab ID unavailable')
      tabIds.push(tab.id)
    } catch (e) {
      failed.push({ index, title: t.title || t.url, error: e.message })
    }
  }
  const result = { opened: tabIds.length, failed, message: '' }
  const messages = []
  if (failed.length)
    messages.push(
      'Could open ' +
        tabIds.length +
        ' of ' +
        total +
        '. Failed: ' +
        failed
          .slice(0, 3)
          .map((f) => f.title + ' (' + f.error + ')')
          .join(', '),
    )
  if (tabIds.length) {
    let grouped = false
    try {
      const id = await api.tabs.group({ tabIds })
      grouped = true
      await api.tabGroups.update(id, { title: item.title, color: item.color || 'purple' })
    } catch (e) {
      messages.push(
        tabIds.length +
          ' tabs opened. ' +
          (grouped ? 'Group label failed' : 'Grouping failed') +
          ': ' +
          e.message,
      )
    }
  }
  result.message = messages.join(' ')
  return result
}
