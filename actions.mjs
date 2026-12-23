export function writeLock(fn) {
  return navigator.locks.request('rabbitHole-library', fn)
}

export function saveRecord(db, item) {
  return db.set({ [item.id]: item })
}

export function deleteRecord(db, item) {
  return db.remove(item.id)
}

export function exportJSON(items) {
  return JSON.stringify(
    { app: 'RabbitHole', schemaVersion: 1, exportedAt: new Date().toISOString(), items },
    null,
    2,
  )
}

export async function restoreTabs(api, item) {
  const tabIds = []
  for (const t of item.tabs) tabIds.push((await api.tabs.create({ url: t.url, active: false })).id)
  const id = await api.tabs.group({ tabIds })
  await api.tabGroups.update(id, { title: item.title, color: item.color || 'purple' })
}
