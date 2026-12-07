import { endpoints } from './public-spec.mjs'

export function validateSpec(spec) {
  const paths = Object.keys(spec.paths).sort()
  if (JSON.stringify(paths) !== JSON.stringify(Object.keys(endpoints).sort())) throw new Error('Public endpoint allowlist mismatch')
  if (spec.servers.length !== 1 || spec.servers[0].url !== 'https://api.peanutmap.org') throw new Error('Unexpected public server')
  if (spec.info.title !== 'PeanutMap API') throw new Error('Unexpected API branding')
  const operations = new Set()
  for (const [path, methods] of Object.entries(spec.paths)) {
    const expected = endpoints[path][2] ? 'post' : 'get'
    if (Object.keys(methods).length !== 1 || !methods[expected]) throw new Error(`Unexpected method: ${path}`)
    const operation = methods[expected]
    if (!operation.operationId || operations.has(operation.operationId)) throw new Error('Invalid operation ID')
    operations.add(operation.operationId)
  }
  function walk(value) {
    if (Array.isArray(value)) return value.forEach(walk)
    if (!value || typeof value !== 'object') return
    if (value.$ref) {
      const parts = value.$ref.split('/')
      if (parts.shift() !== '#') throw new Error('External references are not allowed')
      let found = spec
      for (const part of parts) found = found?.[part.replace(/~1/g, '/').replace(/~0/g, '~')]
      if (!found) throw new Error(`Unresolved reference: ${value.$ref}`)
    }
    Object.values(value).forEach(walk)
  }
  walk(spec)
}
