import test from 'node:test'
import assert from 'node:assert/strict'
import create from './public/engine/engine.mjs'
import { extractRawJsonField } from './rawJson.ts'

test('Wasm returns exact counterexamples and compares in both directions', async () => {
  const engine = await create()
  const runRaw = (a,b) => engine.ccall('run', 'string', ['string'], [JSON.stringify([a,b])])
  const run = (a,b) => JSON.parse(runRaw(a,b))
  assert.equal(run('true','false').counterexampleText, 'null')
  assert.equal(run('false','true').forward.result, 'compatible')
  assert.equal(run('{"const":9007199254740993}', 'false').counterexampleText, '9007199254740993')
  const revBigRaw = runRaw('false', '{"type":"integer","minimum":9007199254740993}')
  assert.equal(extractRawJsonField(revBigRaw, ['reverse', 'counterexample']), '9007199254740993')
  assert.equal(run('false','{"type":"string","minLength":2}').reverse.result, 'incompatible')
  assert.equal(run('{}','{').forward.result, 'error')
})
