import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { isolateOperationClients, adaptScalarReference } from '../scripts/scalar-adapter.mjs'

const require = createRequire(import.meta.url)
const bundle = await readFile(resolve(dirname(require.resolve('@scalar/api-reference')), 'browser/standalone.js'))

test('only the HTTP CodeExample broadcast changes; other Scalar code remains identical', () => {
  const patched = isolateOperationClients(bundle)
  const local = 'd.value=t,t&&e.integration===`client`&&e.eventBus.emit(`workspace:update:selected-client`,t.id)'
  const global = 'd.value=t,t&&e.eventBus.emit(`workspace:update:selected-client`,t.id)'
  assert.equal(patched.split(local).length - 1, 1)
  assert.equal(patched.replace(local, global), bundle.toString('utf8'))
})

test('a Scalar bundle version drift fails rather than silently reverting to global state', () => {
  assert.throws(() => isolateOperationClients(Buffer.concat([bundle, Buffer.from('\n')])), /Scalar standalone changed/)
})


test('Markdown adaptation delegates only clipboard writes and keeps native success/error lifecycle', () => {
  const patched = adaptScalarReference(bundle)
  assert.equal(patched.split('await globalThis.PeanutMapClipboard.writeMarkdown(t);').length - 1, 1)
  assert.ok(!patched.includes('throw Error(`Clipboard is unavailable`)'))
  assert.ok(patched.includes('a.value&&e.getMarkdown===t&&(r.value=!0,c())'))
  assert.ok(patched.includes('actions.copyMarkdownFailed'))
})
