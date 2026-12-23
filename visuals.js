function siteIcon(pageUrl) {
  const icon = document.createElement('img')
  icon.alt = ''
  icon.className = 'site-icon'
  const src = new URL(chrome.runtime.getURL('_favicon/'))
  src.searchParams.set('pageUrl', pageUrl)
  src.searchParams.set('size', '32')
  icon.onload = () => {
    icon.hidden = false
  }
  icon.onerror = () => icon.remove()
  icon.hidden = true
  icon.src = src.href
  return icon
}
