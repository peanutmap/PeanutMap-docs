import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { validateSpec } from './validate-spec.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const dist = resolve(root, 'dist')
const source = JSON.parse(await readFile(resolve(root, 'spec/openapi.json'), 'utf8'))
validateSpec(source)
const description = await readFile(resolve(root, 'content/overview.md'), 'utf8')
const spec = { ...source, info: { ...source.info, description } }
const require = createRequire(import.meta.url)
const scalarDist = dirname(require.resolve('@scalar/api-reference'))
await mkdir(dist, { recursive: true })
await cp(resolve(root, 'src'), dist, { recursive: true })
await cp(resolve(root, 'public'), dist, { recursive: true })
await cp(resolve(scalarDist, 'browser'), resolve(dist, 'scalar'), { recursive: true, filter: path => !path.endsWith('.map') })
await writeFile(resolve(dist, 'openapi.json'), JSON.stringify(spec, null, 2) + '\n')
console.log('Built standalone Scalar documentation in dist/. No adjacent repository required.')
