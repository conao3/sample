import test from 'node:test'
import assert from 'node:assert/strict'
import create from './public/engine/engine.mjs'

test('Wasm returns exact counterexamples and compares in both directions', async () => {
  const engine = await create()
  const run = (a,b) => JSON.parse(engine.ccall('run', 'string', ['string'], [JSON.stringify([a,b])]))
  assert.equal(run('true','false').counterexampleText, 'null')
  assert.equal(run('false','true').forward.result, 'compatible')
  assert.equal(run('{"const":9007199254740993}', 'false').counterexampleText, '9007199254740993')
  assert.equal(run('false','{"type":"string","minLength":2}').reverse.result, 'incompatible')
  assert.equal(run('{}','{').forward.result, 'error')
})
