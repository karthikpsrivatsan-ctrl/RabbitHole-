import { persist } from './saves.mjs'
export async function saveWithReview(item) {
  const result = await persist(item)
  if (!result.existing) return true
  const existing = result.existing
  const modal = document.createElement('dialog')
  modal.setAttribute('aria-label', 'Already saved')
  const title = document.createElement('h2')
  title.textContent = 'Already saved'
  const message = document.createElement('p')
  message.textContent =
    'Update “' +
    existing.title +
    '” to add new highlights, notes and moments. Its existing title and collection stay in place.'
  modal.append(title, message)
  for (const [id, label, value] of [
    ['mergeSave', 'Update save', 'merge'],
    ['keepSave', 'Keep separate', 'separate'],
    ['cancelSave', 'Cancel', ''],
  ]) {
    const button = document.createElement('button')
    button.id = id
    button.textContent = label
    if (value === 'merge') button.className = 'primary'
    button.onclick = () => modal.close(value)
    modal.append(button)
  }
  document.body.append(modal)
  const choice = await new Promise((resolve) => {
    modal.onclose = () => resolve(modal.returnValue)
    modal.showModal()
  })
  modal.remove()
  if (!choice) return false
  await persist(item, choice === 'merge' ? existing.id : choice)
  return true
}
