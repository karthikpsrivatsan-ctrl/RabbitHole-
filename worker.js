import { persist } from './saves.mjs'
import { linkTitle, highlight, capturePage } from './capture.mjs'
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
  await finish(tab, item)
})
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'quick-save') return
  const active = tab || (await chrome.tabs.query({ currentWindow: true, active: true }))[0]
  if (!active?.id) return
  if (!/^https?:\/\//i.test(active.url)) return badge(active, '!')
  const data = await capturePage(chrome, active)
  await finish(active, {
    id: crypto.randomUUID(),
    title: active.title || new URL(active.url).hostname,
    date: Date.now(),
    ...data,
    image: await capturePreview(active.id, data.url),
  })
})
async function finish(tab, item) {
  let text = '✓'
  try {
    const result = await persist(item)
    if (result.existing) {
      const key = 'review:' + item.id
      await chrome.storage.session.set({ [key]: item })
      try {
        await chrome.tabs.create({ url: chrome.runtime.getURL('review.html#' + item.id) })
      } catch (e) {
        await chrome.storage.session.remove(key)
        throw e
      }
      text = '?'
    }
  } catch {
    text = '!'
  }
  await badge(tab, text)
}
async function badge(tab, text) {
  await chrome.action.setBadgeText({ tabId: tab.id, text }).catch(() => {})
  setTimeout(() => chrome.action.setBadgeText({ tabId: tab.id, text: '' }).catch(() => {}), 1800)
}
