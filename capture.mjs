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
  const player = document.querySelector('#movie_player')
  const video = player?.querySelector('video.html5-main-video')
  // Fail closed if the player is missing, switching ads, or belongs to a different watch page.
  const currentId = new URL(location.href).searchParams.get('v')
  const playerId = player?.closest('[video-id]')?.getAttribute('video-id')
  const advertising =
    player?.matches('.ad-showing,.ad-interrupting') ||
    player?.querySelector(
      '.ytp-ad-player-overlay, .ytp-ad-skip-button-container:not([style*="display: none"])',
    )
  const content =
    currentId &&
    (!playerId || playerId === currentId) &&
    !advertising &&
    video &&
    Number.isFinite(video.currentTime)
  return {
    pageUrl: location.href,
    frameUrl: doc === document ? undefined : doc.URL,
    selection: String(doc.getSelection()).trim(),
    description,
    seconds: content ? Math.floor(video.currentTime) : 0,
  }
}

export async function capturePage(api, active) {
  const data = { url: active.url }
  try {
    const [{ result }] = await api.scripting.executeScript({
      target: { tabId: active.id },
      func: readPage,
    })
    if (result.pageUrl && result.pageUrl !== active.url) return data
    if (result.selection) data.highlights = [highlight(result.selection, result.frameUrl)]
    if (result.description) data.description = result.description
    const u = new URL(active.url)
    if (
      result.seconds > 0 &&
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
