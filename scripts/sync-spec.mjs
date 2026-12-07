import { readFile, writeFile } from 'node:fs/promises'
import { projectPublicSpec, fingerprint } from './public-spec.mjs'

const input = process.argv[2]
if (!input) throw new Error('Usage: npm run sync:spec -- /path/to/BackendApi/code/docs/openapi.json')
const raw = await readFile(input, 'utf8')
const output = JSON.stringify(projectPublicSpec(JSON.parse(raw)), null, 2) + '\n'
await writeFile(new URL('../spec/openapi.json', import.meta.url), output)
await writeFile(new URL('../spec/provenance.json', import.meta.url), JSON.stringify({
  source: 'BackendApi/docs/openapi.json', sourceSHA256: fingerprint(raw),
  projectionSHA256: fingerprint(output), importedAt: new Date().toISOString(),
}, null, 2) + '\n')
console.log('Imported 12 public business endpoints. Commit spec/ with the reviewed API release.')
