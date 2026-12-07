import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { validateSpec } from './validate-spec.mjs'
import { locales, localizeSpec } from './localize-spec.mjs'
import { isolateOperationClients } from './scalar-adapter.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const dist = resolve(root, 'dist')
const source = JSON.parse(await readFile(resolve(root, 'spec/openapi.json'), 'utf8'))
validateSpec(source)

const require = createRequire(import.meta.url)
const scalarDist = dirname(require.resolve('@scalar/api-reference'))
await mkdir(dist, { recursive: true })
await cp(resolve(root, 'src'), dist, { recursive: true })
await cp(resolve(root, 'public'), dist, { recursive: true })
await cp(resolve(scalarDist, 'browser'), resolve(dist, 'scalar'), { recursive: true, filter: path => !path.endsWith('.map') })
const standalone = resolve(dist, 'scalar/standalone.js')
await writeFile(standalone, isolateOperationClients(await readFile(standalone)))
await mkdir(resolve(dist, 'openapi'), { recursive: true })
for (const locale of locales) {
  const overviewPath = locale === 'en' ? 'content/overview.md' : `content/${locale}/overview.md`
  const overview = await readFile(resolve(root, overviewPath), 'utf8')
  const messages = locale === 'en' ? {} : JSON.parse(await readFile(resolve(root, `content/${locale}/messages.json`), 'utf8'))
  const spec = localizeSpec(source, locale, messages, overview)
  await writeFile(resolve(dist, `openapi/${locale}.json`), JSON.stringify(spec, null, 2) + '\n')
  if (locale === 'en') await writeFile(resolve(dist, 'openapi.json'), JSON.stringify(spec, null, 2) + '\n')
}
console.log('Built standalone Scalar documentation in dist/. No adjacent repository required.')
