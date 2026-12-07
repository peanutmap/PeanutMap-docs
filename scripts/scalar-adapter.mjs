import { createHash } from 'node:crypto'

// Compatibility boundary for @scalar/api-reference 1.87.0 standalone HTTP CodeExample.
// CodeExample already owns a local selected client. Its subsequent workspace event
// promotes that selection to every operation; suppress only that promotion in docs.
// Keep Scalar's generator, native picker, copy control, and client-mode behavior.
export const SCALAR_BUNDLE_SHA256 = '3741576b93012c57dea6454651bd9f008ef015ff1ffa899d25c86060898b5502'
const upstream = 'd.value=t,t&&e.eventBus.emit(`workspace:update:selected-client`,t.id)'
const isolated = 'd.value=t,t&&e.integration===`client`&&e.eventBus.emit(`workspace:update:selected-client`,t.id)'

export function isolateOperationClients(bundle) {
  const actual = createHash('sha256').update(bundle).digest('hex')
  if (actual !== SCALAR_BUNDLE_SHA256) throw new Error('Scalar standalone changed: review the operation-client adapter before upgrading')
  const source = bundle.toString('utf8')
  if (source.split(upstream).length !== 2) throw new Error('Scalar CodeExample event match is not unique')
  return source.replace(upstream, isolated)
}
