const providers = [
  [['instagram.com'], ['cdninstagram.com', 'fbcdn.net']],
  [
    ['reddit.com', 'redd.it'],
    ['redd.it', 'redditmedia.com', 'redditstatic.com'],
  ],
  [['x.com', 'twitter.com'], ['twimg.com']],
  [['linkedin.com'], ['licdn.com']],
  [['facebook.com'], ['fbcdn.net']],
]
const belongs = (host, domains) => domains.some((d) => host === d || host.endsWith('.' + d))
export function previewURL(url, image) {
  try {
    const u = new URL(url)
    if (belongs(u.hostname, ['youtube.com', 'youtu.be'])) {
      const parts = u.pathname.split('/')
      const id =
        u.hostname === 'youtu.be'
          ? parts[1]
          : ['shorts', 'live', 'embed'].includes(parts[1])
            ? parts[2]
            : u.searchParams.get('v')
      return /^[a-zA-Z0-9_-]{11}$/.test(id || '')
        ? 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'
        : ''
    }
    const vendor = providers.find(([sites]) => belongs(u.hostname, sites))
    if (!vendor || !image || image.length > 4096) return ''
    const src = new URL(image)
    if (
      src.protocol === 'https:' &&
      !src.port &&
      !src.username &&
      !src.password &&
      belongs(src.hostname, vendor[1])
    )
      return src.href
  } catch {}
  return ''
}
export async function capturePreview(tabId, url) {
  if (!providers.some(([sites]) => belongs(new URL(url).hostname, sites))) return ''
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const meta = document.querySelector('meta[property="og:image"],meta[name="twitter:image"]')
        return { url: location.href, image: meta?.content }
      },
    })
    if (result.url === url) return previewURL(url, result.image)
  } catch {}
  return ''
}
