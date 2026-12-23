import { parseBackup, planImport, importNew } from './backup.mjs'
import { writeLock } from './actions.mjs'
const $ = (id) => document.getElementById(id)
const db = chrome.storage.local
const chooser = $('importFile'),
  modal = $('importPreview'),
  apply = $('applyImport')
let pending = []
$('pickImport').onclick = () => chooser.click()
$('cancelImport').onclick = () => modal.close()
modal.onclose = () => {
  pending = []
}
chooser.onchange = async () => {
  const file = chooser.files[0]
  if (!file) return
  chooser.value = ''
  apply.disabled = true
  $('importDetails').textContent = ''
  $('importMessage').textContent = 'Checking backup…'
  modal.showModal()
  try {
    if (file.size > 64 * 1024 * 1024) throw Error('Choose a backup under 64 MB.')
    const records = parseBackup(await file.text())
    const plan = planImport(records, await db.get())
    pending = plan.added
    $('importMessage').textContent =
      pending.length +
      ' new · ' +
      plan.same +
      ' identical · ' +
      plan.conflicts.length +
      ' conflicts · ' +
      plan.invalid.length +
      ' invalid or repeated IDs.'
    const details = ['Only new IDs will be imported. Existing saves stay unchanged.']
    if (plan.invalid.length)
      details.push('Skipped row numbers: ' + plan.invalid.slice(0, 25).join(', '))
    if (plan.conflicts.length)
      details.push(
        'Kept local versions: ' +
          plan.conflicts
            .slice(0, 10)
            .map((r) => r.title)
            .join(', '),
      )
    $('importDetails').textContent = details.join('\n')
    apply.disabled = !pending.length
  } catch (e) {
    $('importMessage').textContent = 'Cannot read backup. ' + e.message
  }
}
apply.onclick = async () => {
  apply.disabled = true
  try {
    const result = await writeLock(() => importNew(db, pending))
    $('importMessage').textContent =
      'Imported ' +
      result.added.length +
      '. Skipped since preview: ' +
      (pending.length - result.added.length) +
      '.'
    pending = []
  } catch (e) {
    $('importMessage').textContent = 'Import failed. ' + e.message
    apply.disabled = false
  }
}
