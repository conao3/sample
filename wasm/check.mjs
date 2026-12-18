import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const name = process.argv[2]
const dir = resolve('demos', name)
const module = await import(pathToFileURL(resolve(process.argv[3], 'engine.mjs')))
const engine = await module.default()
const ages = [-1, 0, 1, 17, 18, 19, 42, 119, 120, 121, 2 ** 32, 1.5, '18', false, null]
const schemas = [
  'true', 'false', '{}', '{"const":9007199254740993}', '{"enum":[0,1,2]}',
  '{"type":"integer","minimum":-4}', '{"type":"number","maximum":2.5}',
  '{"type":"string","minLength":2}', '{"type":"array","items":{"type":"boolean"}}',
  '{"type":"object","required":["a"]}', '{"type":"object","additionalProperties":false}',
  '{"type":"string","pattern":"^ab"}', 'invalid',
]
const cases = name === 'schemafits'
  ? schemas.flatMap(a => schemas.map(b => JSON.stringify([a,b])))
  : ['0','1'].flatMap(flag => [
    '', '{', 'null', '[]', '{}', '{"name":"","age":17,"admin":"yes"}',
    ...ages.flatMap(age => [JSON.stringify({name:'青葉🦋', age}), JSON.stringify({name:'Ada',age,admin:'true'})]),
  ].map(text => flag + text))
const expected = JSON.parse(execFileSync('lake', ['env','lean','--run','../../wasm/Reference.lean', ...cases], {cwd:dir, encoding:'utf8'}))
for (const [i, input] of cases.entries()) {
  assert.equal(engine.ccall('run', 'string', ['string'], [input]), expected[i], input)
}
console.log(name, cases.length, 'native Lean and Wasm results match byte for byte')
