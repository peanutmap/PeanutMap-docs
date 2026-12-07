import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { endpoints, projectPublicSpec, fingerprint } from '../scripts/public-spec.mjs'
import { validateSpec } from '../scripts/validate-spec.mjs'

const raw = await readFile(new URL('../spec/openapi.json', import.meta.url), 'utf8')
const spec = JSON.parse(raw)
const provenance = JSON.parse(await readFile(new URL('../spec/provenance.json', import.meta.url), 'utf8'))

test('public artifact is pinned and contains all business routes with resolved references', () => {
  validateSpec(spec)
  assert.equal(fingerprint(raw), provenance.projectionSHA256)
  assert.equal(Object.keys(spec.paths).length, 12)
  assert.ok(!raw.includes('/health/ready'))
  assert.ok(!raw.includes('localhost'))
})

test('projection drops internal paths and unused internal schemas without changing source DTOs', () => {
  const source = structuredClone(spec)
  source.paths['/internal/secrets'] = { get: { responses: { 200: { $ref: '#/components/schemas/InternalSecret' } } } }
  source.components.schemas.InternalSecret = { type: 'string' }
  const before = structuredClone(source)
  const projected = projectPublicSpec(source)
  assert.deepEqual(source, before)
  assert.ok(!projected.paths['/internal/secrets'])
  assert.ok(!projected.components.schemas.InternalSecret)
  assert.deepEqual(projected.components.schemas, spec.components.schemas)
  for (const [path, methods] of Object.entries(spec.paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      assert.deepEqual(projected.paths[path][method].responses, operation.responses)
      assert.deepEqual(projected.paths[path][method].requestBody, operation.requestBody)
    }
  }
})

test('projection fails if an expected endpoint disappears', () => {
  const source = structuredClone(spec)
  delete source.paths['/api/v1/userinfo']
  assert.throws(() => projectPublicSpec(source), /Missing business endpoint/)
})

test('POST examples obey original DTO field names and required parameters', () => {
  for (const [path, [, , example]] of Object.entries(endpoints)) {
    if (!example) continue
    const content = spec.paths[path].post.requestBody.content['application/json']
    const schema = spec.components.schemas[content.schema.$ref.split('/').at(-1)]
    assert.deepEqual(content.example, example)
    for (const required of schema.required ?? []) assert.ok(Object.hasOwn(example, required), `${path}: ${required}`)
    for (const [name, value] of Object.entries(example)) {
      assert.ok(Object.hasOwn(schema.properties, name), `${path}: ${name}`)
      const type = schema.properties[name].type
      if (type === 'array') assert.ok(Array.isArray(value))
      else assert.equal(typeof value, type === 'integer' ? 'number' : type)
    }
  }
})

test('validator rejects public origin drift and unresolved references', () => {
  const changed = structuredClone(spec)
  changed.servers[0].url = 'http://localhost:8096'
  assert.throws(() => validateSpec(changed), /Unexpected public server/)
  const broken = structuredClone(spec)
  broken.components.schemas.SearchRequest.properties.broken = { $ref: '#/components/schemas/Missing' }
  assert.throws(() => validateSpec(broken), /Unresolved reference/)
})
