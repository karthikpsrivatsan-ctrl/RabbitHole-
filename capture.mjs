import { webURL } from './backup.mjs'
export function highlight(text, frameUrl) {
  return webURL(frameUrl) ? { text, frameUrl } : { text }
}
// Injected into the active tab. Keep this function self-contained.
export function readPage() {
  const meta = (s) => document.querySelector(s)?.content
  const description =
    meta('meta[property="og:description"]') ||
    meta('meta[name="description"]') ||
    document.querySelector('article p')?.innerText?.slice(0, 600) ||
    ''
  let doc = document
  while (doc.activeElement?.tagName === 'IFRAME' && doc.activeElement.contentDocument)
    doc = doc.activeElement.contentDocument
  return {
    frameUrl: doc === document ? undefined : doc.URL,
    selection: String(doc.getSelection()).trim(),
    description,
    seconds: Math.floor(document.querySelector('video')?.currentTime || 0),
  }
}

export async function capturePage(api, active) {
  const data = { url: active.url }
  try {
    const [{ result }] = await api.scripting.executeScript({
      target: { tabId: active.id },
      func: readPage,
    })
    if (result.selection) data.highlights = [highlight(result.selection, result.frameUrl)]
    if (result.description) data.description = result.description
    const u = new URL(active.url)
    if (
      result.seconds &&
      /^(www\.|m\.)?youtube\.com$/.test(u.hostname) &&
      u.pathname === '/watch'
    ) {
      u.searchParams.set('t', result.seconds + 's')
      data.url = u.href
      data.moments = [result.seconds]
    }
  } catch {
    // Chrome pages with restricted scripting can still be saved by URL.
  }
  return data
}

export function summary(item) {
  if (item.note) return item.note
  if (item.highlights?.length) return 'Highlight · ' + item.highlights[0].text
  if (item.excerpt) return 'Saved excerpt · ' + item.excerpt
  if (item.description) return 'Page description · ' + item.description
  return item.tabs?.map((t) => t.title || t.url).join(' · ') || item.url
}

export function linkLabel(url) {
  const u = new URL(url)
  const slug = u.pathname.split('/').filter(Boolean).at(-1) || ''
  let label = slug
  try {
    label = decodeURIComponent(slug)
  } catch {
    /* malformed percent escapes */
  }
  label = label.replace(/[-_]+/g, ' ').trim()
  const host = u.hostname.replace(/^www\./, '')
  return label ? label + ' · ' + host : host
}

export async function linkTitle(api, tabId, frameId, url) {
  try {
    const [{ result }] = await api.scripting.executeScript({
      target: { tabId, frameIds: [frameId ?? 0] },
      args: [url],
      func: (href) => {
        const links = Array.from(document.links).filter((a) => a.href === href)
        const anchor =
          links.find((a) => a.matches(':hover') || a === document.activeElement) ||
          (links.length === 1 ? links[0] : null)
        return (
          anchor?.innerText?.trim() ||
          anchor?.getAttribute('aria-label') ||
          anchor?.title ||
          ''
        )
          .trim()
          .replace(/\s+/g, ' ')
          .slice(0, 240)
      },
    })
    if (result && result !== url) return result
  } catch {
    /* restricted or no longer available frame */
  }
  return linkLabel(url)
}
