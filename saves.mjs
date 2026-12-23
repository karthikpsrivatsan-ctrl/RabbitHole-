import { writeLock, saveRecord } from './actions.mjs'
import { validRecord } from './backup.mjs'

// Preserve meaningful query strings and fragments. Only a video time is a child of its source.
function source(url) {
  const u = new URL(url)
  if (
    /^(www\.|m\.)?youtube\.com$/.test(u.hostname) &&
    u.pathname === '/watch' &&
    u.searchParams.get('v')
  )
    u.searchParams.delete('t')
  return u.href
}
function moments(item) {
  const u = new URL(item.url)
  const t = u.searchParams.get('t')
  const result = [...(item.moments || [])]
  if (t && /^\d{1,9}s?$/.test(t) && source(item.url) !== u.href) result.push(parseInt(t, 10))
  return result
}
export function merge(old, item) {
  const updated = { ...old }
  if (item.title && (!old.title || old.title === old.url)) updated.title = item.title
  if (item.note && item.note !== old.note)
    updated.note = [old.note, item.note].filter(Boolean).join('\n\n')
  if (!old.folder && item.folder) updated.folder = item.folder
  if (item.description) updated.description = item.description
  if (item.image) updated.image = item.image
  const quotes = [...(old.highlights || [])]
  for (const quote of item.highlights || []) {
    if (!quotes.some((h) => h.text === quote.text && h.frameUrl === quote.frameUrl))
      quotes.push(quote)
  }
  if (quotes.length) updated.highlights = quotes
  const times = [...new Set([...moments(old), ...moments(item)])]
  if (times.length) updated.moments = times.sort((a, b) => a - b)
  return updated
}

// Never hold a lock while waiting for a person. Re-read on confirmation.
export async function storeCandidate(db, item, choice) {
  if (!validRecord(item)) throw Error('Cannot save this record. Check its title and web addresses.')
  const data = await db.get()
  if (Object.hasOwn(data, item.id)) throw Error('This save already exists.')
  if (!item.tabs && choice !== 'separate') {
    const key = source(item.url)
    const existing = Object.values(data)
      .filter((x) => x.url && source(x.url) === key)
      .sort((a, b) => b.date - a.date)[0]
    if (existing) {
      if (!choice) return { existing }
      if (choice !== existing.id) throw Error('This save changed. Try again.')
      await saveRecord(db, merge(existing, item))
      return { updated: true }
    }
    if (choice) throw Error('Original save removed. Try again.')
  }
  await saveRecord(db, item)
  return { saved: true }
}

export const persist = (item, choice) =>
  writeLock(() => storeCandidate(chrome.storage.local, item, choice))
