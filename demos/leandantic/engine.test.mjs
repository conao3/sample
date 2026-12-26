import test from 'node:test'
import assert from 'node:assert/strict'
import create from './public/engine/engine.mjs'
import { checkInput, InputError } from './engine.ts'
import { parseSubmitted } from './submitted.ts'

test('Wasm validates input locally and preserves Unicode', async () => {
  const engine = await create()
  const run = text => JSON.parse(engine.ccall('run', 'string', ['string'], [text]))
  const input = '{"age":"53","name":"青葉🦋"}'
  assert.deepEqual(run('0'+input).value, {age:53, name:'青葉🦋', admin:false})
  assert.equal(run('1'+input).errors[0].code, 'nat_type')
  assert.equal(run('0{"name":"","age":17,"admin":"yes"}').errors.length, 3)
  assert.ok(run('0{').errors.length)
})

test('input checks reject only unpaired surrogates', () => {
  for (const text of ['a\ud83e', '\udd8bb', '\udd8b\ud83e']) assert.throws(() => checkInput(text), InputError)
  checkInput('{"name":"青葉🦋","escaped":"\\ud83e"}')
})

test('submitted numbers keep their source text', () => {
  const show = text => JSON.stringify(parseSubmitted(text))
  assert.equal(show('{"age": 9007199254740993}'), '{"age":9007199254740993}')
  assert.equal(show('{"age":1,"age":{"n":[9007199254740993,"x",null]}}'), '{"age":{"n":[9007199254740993,"x",null]}}')
  assert.throws(() => parseSubmitted('{'), SyntaxError)
})
