import { previewURL } from './social.js'
const colors = ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange']
export function webURL(value) {
  if (
    typeof value !== 'string' ||
    !/^https?:\/\/[^/\\\s]/i.test(value) ||
    /[\u0000-\u001f\\]/.test(value)
  )
    return false
  try {
    const u = new URL(value)
    return !!u.hostname && !u.username && !u.password
  } catch {
    return false
  }
}
const object = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const text = (x) => typeof x === 'string'
const only = (x, keys) => object(x) && Object.keys(x).every((k) => keys.includes(k))
const common = ['id', 'title', 'date', 'folder', 'note']
const page = ['url', 'excerpt', 'image', 'description', 'highlights', 'moments']
const validTab = (t) =>
  only(t, ['url', 'title']) && webURL(t.url) && (!('title' in t) || text(t.title))

export function validRecord(r) {
  if (
    !object(r) ||
    !text(r.id) ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(r.id) ||
    r.id in Object.prototype ||
    r.id === 'prototype'
  )
    return false
  if (!Number.isSafeInteger(r.date) || r.date < 0 || r.date > 8640000000000000 || !text(r.title))
    return false
  if (['folder', 'note', 'excerpt', 'image'].some((k) => k in r && !text(r[k]))) return false
  if ('tabs' in r)
    return (
      only(r, [...common, 'tabs', 'color']) &&
      Array.isArray(r.tabs) &&
      r.tabs.length > 0 &&
      r.tabs.every(validTab) &&
      (!('color' in r) || colors.includes(r.color))
    )
  if (!only(r, [...common, ...page]) || !webURL(r.url)) return false
  if ('description' in r && !text(r.description)) return false
  if (
    'highlights' in r &&
    (!Array.isArray(r.highlights) ||
      !r.highlights.every(
        (h) =>
          only(h, ['text', 'frameUrl']) &&
          (!('frameUrl' in h) || webURL(h.frameUrl)) &&
          text(h.text) &&
          h.text.trim(),
      ))
  )
    return false
  if (
    'moments' in r &&
    (!Array.isArray(r.moments) || !r.moments.every((s) => Number.isSafeInteger(s) && s >= 0))
  )
    return false
  return !r.image || (webURL(r.image) && previewURL(r.url, r.image) === r.image)
}

export function parseBackup(json) {
  const value = JSON.parse(json)
  if (Array.isArray(value)) return value
  if (value?.app === 'RabbitHole' && value.schemaVersion === 1 && Array.isArray(value.items))
    return value.items
  throw Error('Choose a RabbitHole JSON backup (version 1 or a legacy array).')
}
function equal(a, b) {
  if (a === b) return true
  if (
    !a ||
    !b ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false
  return (
    Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]))
  )
}
export function planImport(records, existing) {
  const counts = new Map()
  for (const r of records) if (text(r?.id)) counts.set(r.id, (counts.get(r.id) || 0) + 1)
  const plan = { added: [], invalid: [], conflicts: [], same: 0 }
  records.forEach((r, i) => {
    if (!validRecord(r) || counts.get(r.id) > 1) plan.invalid.push(i + 1)
    else if (!Object.hasOwn(existing, r.id)) plan.added.push(r)
    else if (equal(r, existing[r.id])) plan.same++
    else plan.conflicts.push(r)
  })
  return plan
}
// Recheck the actual storage state in the write lock. Only insert previewed new IDs.
export async function importNew(db, records) {
  const plan = planImport(records, await db.get())
  if (plan.added.length) await db.set(Object.fromEntries(plan.added.map((r) => [r.id, r])))
  return plan
}
