export const LANGUAGE_KEY = 'peanutmap-api-docs-language'
export const languages = [
  { id: 'en', scalar: 'en', label: 'English' },
  { id: 'zh', scalar: 'zh-CN', label: '简体中文' },
  { id: 'zh-TW', scalar: 'zh-TW', label: '繁體中文' },
  { id: 'ru', scalar: 'ru', label: 'Русский' },
]
export function readPreference(value) {
  return value === 'auto' || languages.some(language => language.id === value) ? value : 'auto'
}
export function resolveLocale(preference, browserLanguages = []) {
  if (readPreference(preference) !== 'auto') return preference
  for (const raw of browserLanguages) {
    const tag = String(raw).replaceAll('_', '-').toLowerCase()
    if (/^zh(?:-|$)/.test(tag)) {
      if (tag.includes('-hans')) return 'zh'
      return /(?:^|-)(hant|tw|hk|mo)(?:-|$)/.test(tag) ? 'zh-TW' : 'zh'
    }
    if (/^ru(?:-|$)/.test(tag)) return 'ru'
    if (/^en(?:-|$)/.test(tag)) return 'en'
  }
  return 'en'
}
