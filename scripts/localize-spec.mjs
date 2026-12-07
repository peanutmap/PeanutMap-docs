import { languages } from '../src/locale-policy.mjs'

export const locales = languages.map(language => language.id)
export function localizeSpec(source, locale, messages, overview) {
  const spec = structuredClone(source)
  function translate(value) {
    if (Array.isArray(value)) return value.forEach(translate)
    if (!value || typeof value !== 'object') return
    for (const [key, text] of Object.entries(value)) {
      if (['summary', 'description', 'title'].includes(key) && typeof text === 'string') {
        if (locale === 'en') continue
        if (!Object.hasOwn(messages, text)) throw new Error(`Missing ${locale} translation: ${text}`)
        value[key] = messages[text]
      } else translate(text)
    }
  }
  translate(spec)
  if (locale !== 'en') spec.info.contact.name = messages[source.info.contact.name]
  spec.info.description = overview
  for (const tag of spec.tags) tag['x-displayName'] = locale === 'en' ? tag.name : messages[tag.name]
  return spec
}
