import { createHash } from 'node:crypto'

export const endpoints = {
  '/api/v1/userinfo': ['Account', 'Account and API quota', null],
  '/api/v1/search/policy': ['Account', 'Query policy', null],
  '/api/v1/search/data': ['Search', 'Search observations', { sql_text: 'ip="203.0.113.10" && port="443"', page: 1, page_size: 1 }],
  '/api/v1/search/batch': ['Search', 'Search an OR union', { sql_list: ['port="443"', 'port="80"'], page: 1, page_size: 1 }],
  '/api/v1/search/rank': ['Search', 'Aggregate observations', { sql_text: 'port="443"' }],
  '/api/v1/search/history': ['Search', 'Service observation history', { ip: '203.0.113.10', port: 443, page: 1, pageSize: 20 }],
  '/api/v1/ip/info': ['IP intelligence', 'Latest IP observation', { ip: '203.0.113.10' }],
  '/api/v1/ip/port': ['IP intelligence', 'IP service observations', { ip: '203.0.113.10', page: 1, pageSize: 20 }],
  '/api/v1/ip/domain': ['IP intelligence', 'Domains associated with an IP', { ip: '203.0.113.10', pageSize: 20 }],
  '/api/v1/ip/statistics': ['IP intelligence', 'IP observation count', { ip: '203.0.113.10' }],
  '/api/v1/domain/record': ['DNS intelligence', 'DNS observation history', { domain: 'example.com', pageSize: 20 }],
  '/api/v1/domain/statistics': ['DNS intelligence', 'Current DNS groups', { domain: 'example.com' }],
}

export function projectPublicSpec(source) {
  const spec = structuredClone(source)
  if (spec.openapi !== '3.0.3') throw new Error('Review the projection before changing OpenAPI versions')
  spec.info = {
    title: 'PeanutMap API', version: source.info.version,
    description: 'Search internet asset observations, IP services, and DNS history with your PeanutMap API Key.',
    contact: { name: 'PeanutMap support', email: 'admin@peanutmap.org', url: 'https://www.peanutmap.org' },
  }
  spec.servers = [{ url: 'https://api.peanutmap.org', description: 'Production API' }]
  spec.paths = {}
  for (const [path, [tag, summary, example]] of Object.entries(endpoints)) {
    const item = source.paths[path]
    if (!item) throw new Error(`Missing business endpoint: ${path}`)
    spec.paths[path] = structuredClone(item)
    const operation = Object.values(spec.paths[path])[0]
    operation.tags = [tag]
    operation.summary = summary
    if (example) operation.requestBody.content['application/json'].example = example
  }
  spec.tags = [...new Set(Object.values(endpoints).map(([tag]) => tag))].map(name => ({ name }))
  spec.components.securitySchemes.APIKeyBearer.description = 'Create an API Key in your PeanutMap account. Send Authorization: Bearer <API_KEY>. Browser login tokens are not accepted.'
  // Retain only components reachable from the public paths and global security.
  const components = {}
  function collect(value) {
    if (Array.isArray(value)) return value.forEach(collect)
    if (!value || typeof value !== 'object') return
    if (value.$ref) {
      const match = /^#\/components\/([^/]+)\/([^/]+)$/.exec(value.$ref)
      if (!match) throw new Error(`Unsupported reference: ${value.$ref}`)
      const [, group, name] = match
      if (!components[group]?.[name]) {
        const definition = spec.components[group]?.[name]
        if (!definition) throw new Error(`Unresolved reference: ${value.$ref}`)
        components[group] ??= {}
        components[group][name] = definition
        collect(definition)
      }
    }
    Object.values(value).forEach(collect)
  }
  collect(spec.paths)
  for (const requirement of spec.security ?? []) {
    for (const name of Object.keys(requirement)) collect({ $ref: `#/components/securitySchemes/${name}` })
  }
  spec.components = components
  return spec
}

export const fingerprint = content => createHash('sha256').update(content).digest('hex')
