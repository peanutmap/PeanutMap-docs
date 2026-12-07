import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { readPreference, resolveLocale } from '../src/locale-policy.mjs'
import { localizeSpec, locales } from '../scripts/localize-spec.mjs'

const source = JSON.parse(await readFile(new URL('../spec/openapi.json', import.meta.url), 'utf8'))
const technical = value => {
  if (Array.isArray(value)) return value.map(technical)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !['description', 'summary', 'title', 'x-displayName'].includes(key))
    .map(([key, item]) => [key, technical(item)]))
}

test('browser language matching respects order, scripts and regional variants', () => {
  for (const [tags, expected] of [
    [['en-US'], 'en'], [['zh-CN'], 'zh'], [['zh-SG'], 'zh'], [['zh-TW'], 'zh-TW'],
    [['zh-HK'], 'zh-TW'], [['zh-MO'], 'zh-TW'], [['zh-Hant-US'], 'zh-TW'],
    [['zh-Hans-HK'], 'zh'], [['ru-RU'], 'ru'], [['de-DE', 'ru'], 'ru'],
    [['en-GB', 'zh-TW'], 'en'], [['fr'], 'en'], [[], 'en'],
  ]) assert.equal(resolveLocale('auto', tags), expected, tags.join(','))
  assert.equal(resolveLocale('ru', ['zh-CN']), 'ru')
  assert.equal(readPreference('unsupported'), 'auto')
})

for (const locale of locales) {
  test(`${locale} translates all documentation without changing technical fields or stable tags`, async () => {
    const overviewPath = locale === 'en' ? '../content/overview.md' : `../content/${locale}/overview.md`
    const overview = await readFile(new URL(overviewPath, import.meta.url), 'utf8')
    const messages = locale === 'en' ? {} : JSON.parse(await readFile(new URL(`../content/${locale}/messages.json`, import.meta.url), 'utf8'))
    const original = structuredClone(source)
    const localized = localizeSpec(source, locale, messages, overview)
    assert.deepEqual(source, original)
    assert.deepEqual(technical(localized.paths), technical(source.paths))
    assert.deepEqual(technical(localized.components), technical(source.components))
    assert.deepEqual(localized.tags.map(tag => tag.name), source.tags.map(tag => tag.name))
    assert.ok(overview.includes('X-Request-ID') && overview.includes('nextCursor'))
    if (locale !== 'en') {
      assert.notEqual(localized.paths['/api/v1/search/data'].post.summary, source.paths['/api/v1/search/data'].post.summary)
      assert.ok(localized.tags.every(tag => typeof tag['x-displayName'] === 'string'))
      delete messages['Search observations']
      assert.throws(() => localizeSpec(source, locale, messages, overview), /Missing .* translation/)
    }
  })
}
