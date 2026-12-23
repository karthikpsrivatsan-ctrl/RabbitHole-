export function sessions(rows) {
  const groups = []
  for (const r of [...rows].sort((a, b) => a.visitTime - b.visitTime)) {
    const prev = groups.at(-1)?.at(-1)
    if (
      !prev ||
      r.visitTime - prev.visitTime > 20 * 60000 ||
      new Date(prev.visitTime).toDateString() !== new Date(r.visitTime).toDateString()
    )
      groups.push([])
    groups.at(-1).push(r)
  }
  return groups.reverse()
}

export function match(r, query) {
  const text = (r.title + ' ' + r.url).toLowerCase()
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((word) => text.includes(word))
}

export function forest(rows) {
  const seen = new Map(),
    roots = []
  for (const r of rows) {
    const node = { r, children: [] }
    const parent = seen.get(r.referringVisitId)
    if (parent) parent.children.push(node)
    else roots.push(node)
    seen.set(r.visitId, node)
  }
  return roots
}

// Search returns one row per URL. Expand repeated visits before grouping.
export async function readRange(api, startTime, endTime, valid) {
  const hits = await api.search({ text: '', startTime, endTime, maxResults: 1001 })
  const urls = hits.slice(0, 1000).filter((x) => /^https?:\/\//.test(x.url))
  const rows = []
  for (let i = 0; i < urls.length && valid(); i += 16) {
    await Promise.all(
      urls.slice(i, i + 16).map(async ({ title, url }) => {
        for (const visit of await api.getVisits({ url })) {
          if (visit.visitTime >= startTime && visit.visitTime < endTime)
            rows.push({ ...visit, title: title || new URL(url).hostname, url })
        }
      }),
    )
  }
  return { groups: sessions(rows), limited: hits.length > 1000 }
}
