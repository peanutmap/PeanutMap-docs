import { languages } from './locale-policy.mjs'

export function createLanguageMenu(onChange) {
  const menu = document.querySelector('#language-menu')
  const trigger = menu.querySelector('summary')
  const options = [...menu.querySelectorAll('button[data-language-value]')]
  function close(restoreFocus = false) {
    menu.open = false
    if (restoreFocus) trigger.focus()
  }
  menu.addEventListener('click', event => {
    const option = event.target.closest('button[data-language-value]')
    if (!option) return
    onChange(option.dataset.languageValue)
    close(true)
  })
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close(true)
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      menu.open = true
      const index = options.indexOf(document.activeElement)
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
        : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
      options[next].focus()
    }
  })
  menu.addEventListener('toggle', () => trigger.setAttribute('aria-expanded', String(menu.open)))
  document.addEventListener('pointerdown', event => { if (!menu.contains(event.target)) close() })
  menu.addEventListener('focusout', event => { if (event.relatedTarget && !menu.contains(event.relatedTarget)) close() })
  return {
    update(preference, locale, messages) {
      const current = languages.find(language => language.id === locale)
      menu.querySelector('[data-current-language]').textContent = current.label
      trigger.setAttribute('aria-label', `${messages.language}: ${current.label}`)
      menu.querySelector('[data-language-value="auto"] .language-option-label').textContent = messages.auto
      for (const option of options) {
        option.setAttribute('aria-pressed', String(option.dataset.languageValue === preference))
      }
    },
  }
}
