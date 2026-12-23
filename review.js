import { saveWithReview } from './duplicate.mjs'
const message = document.getElementById('status')
const key = 'review:' + location.hash.slice(1)
try {
  const storage = chrome.storage.session
  const item = (await storage.get(key))[key]
  if (!item) throw Error('This request has expired.')
  await storage.remove(key)
  message.textContent = item.title
  message.textContent = (await saveWithReview(item))
    ? 'Saved. You can close this tab.'
    : 'Cancelled. Your library is unchanged.'
} catch (e) {
  message.textContent = e.message
}
