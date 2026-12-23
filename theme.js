// Runs before styles load. Extension pages share this origin, independently of saved clips.
;(() => {
  const key = 'appearance'
  const system = matchMedia('(prefers-color-scheme: dark)')
  let select
  function apply() {
    const saved = localStorage.getItem(key)
    const choice = ['light', 'dark'].includes(saved) ? saved : 'system'
    document.documentElement.dataset.theme =
      choice === 'system' ? (system.matches ? 'dark' : 'light') : choice
    if (select) {
      select.value = choice
      select.parentElement.title = 'Appearance · ' + select.selectedOptions[0].text
    }
  }
  apply()
  system.addEventListener('change', apply)
  addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) apply()
  })
  document.addEventListener('DOMContentLoaded', () => {
    const control = document.createElement('label')
    control.className = 'appearance'
    select = document.createElement('select')
    select.setAttribute('aria-label', 'Appearance')
    for (const name of ['System', 'Light', 'Dark']) {
      select.add(new Option(name, name.toLowerCase()))
    }
    select.onchange = () => {
      localStorage.setItem(key, select.value)
      apply()
    }
    control.append(select)
    ;(document.querySelector('header nav') || document.querySelector('header')).append(control)
    apply()
  })
})()
