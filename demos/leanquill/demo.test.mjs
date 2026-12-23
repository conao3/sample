import test from 'node:test'
import assert from 'node:assert/strict'
import {
  checkIdentifier,
  compileCreateTable,
  compileDelete,
  compileInList,
  compileSelect,
  compileUpdate,
  compileUpsert,
} from './quill-api.ts'

test('SELECT with LEFT JOIN lifts note_id to nullable and passes all round-trip checks', () => {
  const res = compileSelect('Matcha', 1n, true, false, false, 10, false, 0)
  assert.equal(res.ok, true)
  assert.equal(res.lexRoundTripOk, true)
  assert.equal(res.parseRoundTripOk, true)
  assert.equal(res.slotsContiguous, true)
  assert.equal(res.erasedSqlMatches, true)
  assert.equal(res.noNulBytes, true)
  assert.equal(res.params.length, 2)
  assert.equal(res.params[0].slot, 1n)
  assert.equal(res.params[0].value, 'Matcha')
  assert.equal(res.params[1].slot, 2n)
  assert.equal(res.params[1].value, '1')
  const noteIdCol = res.columns.find(c => c.name === 'note_id')
  assert.equal(noteIdCol?.nullable, true)
  assert.equal(noteIdCol?.leanType, 'Option Int64')
})

test('SELECT with INNER JOIN keeps note_id non-null', () => {
  const res = compileSelect('Sencha', 5n, false, false, true, 20, true, 5)
  assert.equal(res.ok, true)
  assert.match(res.sql, /INNER JOIN/)
  assert.match(res.sql, /ORDER BY "items"\."id" DESC LIMIT 20 OFFSET 5/)
  const noteIdCol = res.columns.find(c => c.name === 'note_id')
  assert.equal(noteIdCol?.nullable, false)
  assert.equal(noteIdCol?.leanType, 'Int64')
})

test('SQL injection payload produces byte-for-byte identical SQL string', () => {
  const safe = compileSelect('Matcha', 1n, true, false, false, 10, false, 0)
  const sqli = compileSelect("Sencha'; DROP TABLE items; --", 1n, true, false, false, 10, false, 0)
  assert.equal(sqli.sql, safe.sql)
  assert.equal(sqli.params[0].value, "Sencha'; DROP TABLE items; --")
  assert.equal(sqli.lexRoundTripOk, true)
  assert.equal(sqli.parseRoundTripOk, true)
})

test('Empty IN list compiles to FALSE instead of invalid IN ()', () => {
  const empty = compileInList([])
  assert.equal(empty.ok, true)
  assert.match(empty.sql, /WHERE FALSE/)
  assert.equal(empty.params.length, 0)
  assert.equal(empty.parseRoundTripOk, true)

  const two = compileInList(['TEA-01', 'TEA-02'])
  assert.equal(two.ok, true)
  assert.match(two.sql, /IN \(\?1, \?2\)/)
  assert.equal(two.params.length, 2)
  assert.equal(two.parseRoundTripOk, true)
})

test('UPSERT, UPDATE, DELETE, and CREATE TABLE STRICT compile and round-trip cleanly', () => {
  const upsert = compileUpsert('TEA-01', 'Sencha', 20n, 20n)
  assert.equal(upsert.ok, true)
  assert.match(upsert.sql, /ON CONFLICT \("sku"\) DO UPDATE SET "quantity" = \?4 RETURNING/)
  assert.equal(upsert.parseRoundTripOk, true)

  const upd = compileUpdate('TEA-01', 30n)
  assert.equal(upd.ok, true)
  assert.match(upd.sql, /^UPDATE "items" SET "quantity" = \?1 WHERE/)
  assert.equal(upd.parseRoundTripOk, true)

  const del = compileDelete('TEA-01')
  assert.equal(del.ok, true)
  assert.match(del.sql, /^DELETE FROM "items" WHERE/)
  assert.equal(del.parseRoundTripOk, true)

  const ddl = compileCreateTable(false, true)
  assert.equal(ddl.ok, true)
  assert.match(ddl.sql, /^CREATE TABLE IF NOT EXISTS "items".*STRICT$/)
  assert.equal(ddl.parseRoundTripOk, true)
})

test('Identifier quoting round-trips quotes and rejects empty or NUL', () => {
  const quoted = checkIdentifier('a"b; --')
  assert.equal(quoted.valid, true)
  assert.equal(quoted.quoted, '"a""b; --"')
  assert.equal(quoted.decoded, 'a"b; --')
  assert.equal(quoted.roundTripOk, true)

  assert.equal(checkIdentifier('').valid, false)
  assert.equal(checkIdentifier('a\u0000b').valid, false)
})
