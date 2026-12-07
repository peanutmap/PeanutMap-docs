import { languages, LANGUAGE_KEY, readPreference, resolveLocale } from './locale-policy.mjs'
import { headerMessages } from './header-messages.mjs'

const select = document.querySelector('#language')
let preference = 'auto'
try { preference = readPreference(localStorage.getItem(LANGUAGE_KEY)) } catch { /* Storage is optional. */ }
let reference
let activeLocale

function applyLanguage() {
  const locale = resolveLocale(preference, navigator.languages?.length ? navigator.languages : [navigator.language])
  const messages = headerMessages[locale]
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : locale
  document.title = messages.title
  document.querySelector('[data-docs]').textContent = messages.docs
  document.querySelector('nav').setAttribute('aria-label', messages.navigation)
  document.querySelector('[data-key]').textContent = messages.key
  document.querySelector('[data-website]').textContent = messages.website
  document.querySelector('[data-language]').textContent = messages.language
  select.setAttribute('aria-label', messages.language)
  select.options[0].textContent = messages.auto
  select.value = preference
  const url = `/openapi/${locale}.json`
  document.querySelector('[data-download]').href = url
  document.querySelector('[data-download]').textContent = messages.download
  if (locale === activeLocale) return
  activeLocale = locale
  const configuration = {
    url,
    localization: { locale: languages.find(language => language.id === locale).scalar },
    theme: 'default', layout: 'modern', darkMode: false,
    withDefaultFonts: false, hideClientButton: true, hideTestRequestButton: true,
    showDeveloperTools: 'never', persistAuth: false, telemetry: false,
    agent: { disabled: true }, proxyUrl: '', defaultHttpClient: 'shell/curl',
    featuredClients: ['shell/curl', 'java/nethttp', 'node/fetch', 'python/python3', 'go/native'],
    documentDownloadType: 'json',
    customCss: '.scalar-api-reference { --scalar-font: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; --scalar-font-code: ui-monospace, SFMono-Regular, Consolas, monospace; }',
  }
  if (reference) reference.updateConfiguration(configuration)
  else {
    document.querySelector('.loading').textContent = messages.loading
    reference = Scalar.createApiReference('#app', configuration)
  }
}
select.addEventListener('change', () => {
  preference = readPreference(select.value)
  try { localStorage.setItem(LANGUAGE_KEY, preference) } catch { /* Keep selection in memory. */ }
  applyLanguage()
})
window.addEventListener('languagechange', () => { if (preference === 'auto') applyLanguage() })
const header = document.querySelector('.site-header')
const measureHeader = () => document.documentElement.style.setProperty('--site-header-height', `${header.getBoundingClientRect().height}px`)
new ResizeObserver(measureHeader).observe(header)
measureHeader()
applyLanguage()
