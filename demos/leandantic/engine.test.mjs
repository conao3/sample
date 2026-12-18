import test from 'node:test'
import assert from 'node:assert/strict'
import create from './public/engine/engine.mjs'

test('Wasm validates input locally and preserves Unicode', async () => {
  const engine = await create()
  const run = text => JSON.parse(engine.ccall('run', 'string', ['string'], [text]))
  const input = '{"age":"53","name":"青葉🦋"}'
  assert.deepEqual(run('0'+input).value, {age:53, name:'青葉🦋', admin:false})
  assert.equal(run('1'+input).errors[0].code, 'nat_type')
  assert.equal(run('0{"name":"","age":17,"admin":"yes"}').errors.length, 3)
  assert.ok(run('0{').errors.length)
})
