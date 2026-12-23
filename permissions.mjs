// Called directly by the Review tabs button, never by opening the popup.
export async function reviewTabs(api, windowId) {
  const allowed = await api.permissions.request({ permissions: ['tabs'] })
  if (!allowed) return null
  const tabs = await api.tabs.query({ windowId })
  return tabs.filter((t) => /^https?:\/\//i.test(t.url))
}
