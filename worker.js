import { linkTitle, highlight } from './capture.mjs'
import { capturePreview } from './social.js'
chrome.runtime.onInstalled.addListener(async () => {
  await chrome.contextMenus.removeAll()
  chrome.contextMenus.create({
    id: 'clip',
    title: 'Save to RabbitHole',
    contexts: ['selection', 'link', 'page'],
    documentUrlPatterns: ['https://*/*', 'http://*/*'],
  })
})
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const url = info.selectionText ? tab.url : info.linkUrl || tab.url
  if (!/^https?:/.test(url)) return
  const id = crypto.randomUUID()
  const item = {
    id,
    url,
    title:
      info.linkUrl && !info.selectionText
        ? await linkTitle(chrome, tab.id, info.frameId, url)
        : tab.title || new URL(url).hostname,
    ...(info.selectionText ? { highlights: [highlight(info.selectionText, info.frameUrl)] } : {}),
    date: Date.now(),
  }
  if (url === tab.url) item.image = await capturePreview(tab.id, url)
  let text = '✓'
  try {
    await chrome.storage.local.set({ [id]: item })
  } catch {
    text = '!'
  }
  await chrome.action.setBadgeText({ tabId: tab.id, text })
  setTimeout(() => chrome.action.setBadgeText({ tabId: tab.id, text: '' }).catch(() => {}), 1800)
})
