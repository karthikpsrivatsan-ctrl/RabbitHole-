// Injected into the active tab. Keep this function self-contained.
export function readPage() {
  const meta = (s) => document.querySelector(s)?.content
  const description =
    meta('meta[property="og:description"]') ||
    meta('meta[name="description"]') ||
    document.querySelector('article p')?.innerText?.slice(0, 600) ||
    ''
  return {
    selection: String(getSelection()).trim(),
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
    if (result.selection) data.highlights = [{ text: result.selection }]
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
