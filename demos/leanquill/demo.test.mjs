import test from 'node:test'
import assert from 'node:assert/strict'
import {
  checkIdentifier,
  compileAggregate,
  compileCreateIndex,
  compileCreateTable,
  compileDelete,
  compileInList,
  compileSelect,
  compileUpdate,
  compileUpsert,
  planMigrationDemo,
} from './quill-api.ts'
import { wellFormed } from './text.ts'

function assertLive(res) {
  assert.equal(res.ok, true)
  assert.equal(res.lexRoundTripOk, true)
  assert.equal(res.parseRoundTripOk, true)
  assert.equal(res.slotsContiguous, true)
  assert.equal(res.erasedSqlMatches, true)
  assert.equal(res.noNulBytes, true)
}

function assertMigrationLive(res) {
  assert.equal(res.ok, true)
  assert.equal(res.parseRoundTripOk, true)
  assert.equal(res.lexRoundTripOk, true)
  assert.equal(res.slotsContiguous, true)
  assert.equal(res.noNulBytes, true)
}

test('SELECT with LEFT JOIN lifts note_id to nullable in SQLite and PostgreSQL', () => {
  for (const [usePostgres, mark] of [[false, '?'], [true, '$']]) {
    const res = compileSelect('Matcha', 1n, true, false, false, 10, false, 0, usePostgres)
    assertLive(res)
    assert.match(res.sql, new RegExp(`"items"\\."name" = \\${mark}1`))
    assert.match(res.sql, new RegExp(`"items"\\."quantity" >= \\${mark}2`))
    if (usePostgres) assert.doesNotMatch(res.sql, /\?1/)
    else assert.doesNotMatch(res.sql, /\$1/)
    assert.equal(res.params.length, 2)
    assert.equal(res.params[0].slot, 1n)
    assert.equal(res.params[0].value, 'Matcha')
    assert.equal(res.params[1].slot, 2n)
    assert.equal(res.params[1].value, '1')
    const noteIdCol = res.columns.find(c => c.name === 'note_id')
    assert.equal(noteIdCol?.nullable, true)
    assert.equal(noteIdCol?.leanType, 'Option Int64')
  }
})

test('SELECT with INNER JOIN keeps note_id non-null in both dialects', () => {
  for (const usePostgres of [false, true]) {
    const res = compileSelect('Sencha', 5n, false, false, true, 20, true, 5, usePostgres)
    assertLive(res)
    assert.match(res.sql, /INNER JOIN/)
    assert.match(res.sql, /ORDER BY "items"\."id" DESC LIMIT 20 OFFSET 5/)
    const noteIdCol = res.columns.find(c => c.name === 'note_id')
    assert.equal(noteIdCol?.nullable, false)
    assert.equal(noteIdCol?.leanType, 'Int64')
  }
})

test('SQL injection payload produces byte-for-byte identical SQL string in both dialects', () => {
  for (const usePostgres of [false, true]) {
    const safe = compileSelect('Matcha', 1n, true, false, false, 10, false, 0, usePostgres)
    const sqli = compileSelect("Sencha'; DROP TABLE items; --", 1n, true, false, false, 10, false, 0, usePostgres)
    assert.equal(sqli.sql, safe.sql)
    assert.equal(sqli.params[0].value, "Sencha'; DROP TABLE items; --")
    assertLive(sqli)
  }
})

test('Empty IN list compiles to FALSE and placeholders follow the selected dialect', () => {
  for (const [usePostgres, mark] of [[false, '?'], [true, '$']]) {
    const empty = compileInList([], usePostgres)
    assertLive(empty)
    assert.match(empty.sql, /WHERE FALSE/)
    assert.equal(empty.params.length, 0)

    const two = compileInList(['TEA-01', 'TEA-02'], usePostgres)
    assertLive(two)
    assert.match(two.sql, new RegExp(`IN \\(\\${mark}1, \\${mark}2\\)`))
    assert.equal(two.params.length, 2)
  }
})

test('UPSERT, UPDATE, DELETE, and CREATE TABLE STRICT compile per dialect', () => {
  for (const [usePostgres, mark] of [[false, '?'], [true, '$']]) {
    const upsert = compileUpsert('TEA-01', 'Sencha', 20n, 20n, usePostgres)
    assertLive(upsert)
    assert.match(upsert.sql, new RegExp(`ON CONFLICT \\("sku"\\) DO UPDATE SET "quantity" = \\${mark}4 RETURNING`))

    const upd = compileUpdate('TEA-01', 30n, usePostgres)
    assertLive(upd)
    assert.match(upd.sql, new RegExp(`^UPDATE "items" SET "quantity" = \\${mark}1 WHERE`))

    const del = compileDelete('TEA-01', usePostgres)
    assertLive(del)
    assert.match(del.sql, new RegExp(`^DELETE FROM "items" WHERE \\("items"\\."sku" = \\${mark}1\\) RETURNING`))
  }

  const sqliteDdl = compileCreateTable(false, true, false)
  assertLive(sqliteDdl)
  assert.match(sqliteDdl.sql, /^CREATE TABLE IF NOT EXISTS "items".*"id" INTEGER PRIMARY KEY NOT NULL.*\) STRICT$/)
  assert.doesNotMatch(sqliteDdl.sql, /BIGINT/)

  const pgDdl = compileCreateTable(false, true, true)
  assertLive(pgDdl)
  assert.match(pgDdl.sql, /^CREATE TABLE IF NOT EXISTS "items".*"id" BIGINT PRIMARY KEY NOT NULL.*\)$/)
  assert.doesNotMatch(pgDdl.sql, /STRICT|INTEGER/)
})

test('Notes DDL emits a cascading foreign key and parses back in both dialects', () => {
  for (const usePostgres of [false, true]) {
    const res = compileCreateTable(true, true, usePostgres)
    assertLive(res)
    assert.match(res.sql, /REFERENCES "items" \("id"\) ON DELETE CASCADE/)
    assert.match(res.sql, /"item_id" (INTEGER|BIGINT) NOT NULL REFERENCES "items"/)
    if (usePostgres) {
      assert.match(res.sql, /"id" BIGINT PRIMARY KEY NOT NULL/)
      assert.doesNotMatch(res.sql, /STRICT/)
    } else {
      assert.match(res.sql, /"id" INTEGER PRIMARY KEY NOT NULL/)
      assert.match(res.sql, /\) STRICT$/)
    }
  }
})

test('CREATE INDEX supports UNIQUE and IF NOT EXISTS in both dialects', () => {
  for (const usePostgres of [false, true]) {
    const unique = compileCreateIndex(true, true, usePostgres)
    assertLive(unique)
    assert.equal(unique.sql, 'CREATE UNIQUE INDEX IF NOT EXISTS "items_by_name_quantity" ON "items" ("name", "quantity")')

    const plain = compileCreateIndex(false, false, usePostgres)
    assertLive(plain)
    assert.equal(plain.sql, 'CREATE INDEX "items_by_name_quantity" ON "items" ("name", "quantity")')
  }
})

test('GROUP BY with COUNT(*) and SUM Option Int64 plus HAVING compiles in both dialects', () => {
  for (const [usePostgres, mark] of [[false, '?'], [true, '$']]) {
    const res = compileAggregate(10n, usePostgres)
    assertLive(res)
    assert.match(res.sql, /SELECT "items"\."name" AS "name", COUNT\(\*\) AS "n", SUM\("items"\."quantity"\) AS "total"/)
    assert.match(res.sql, /GROUP BY "items"\."name"/)
    assert.match(res.sql, new RegExp(`HAVING \\(SUM\\("items"\\."quantity"\\) >= \\${mark}1\\)`))
    assert.equal(res.params.length, 1)
    assert.equal(res.params[0].value, '10')
    assert.deepEqual(res.columns.map(c => [c.name, c.leanType, c.nullable]), [
      ['name', 'String', false],
      ['n', 'Int64', false],
      ['total', 'Option Int64', true],
    ])
  }
})

test('Migration scenario 0 adds a nullable column non-destructively', () => {
  for (const usePostgres of [false, true]) {
    const res = planMigrationDemo(0, usePostgres)
    assertMigrationLive(res)
    assert.equal(res.isDestructive, false)
    assert.deepEqual(res.statements, ['ALTER TABLE "items" ADD COLUMN "origin" TEXT'])
    assert.deepEqual(res.hazards, [])
    assert.equal(res.steps.length, 1)
    assert.equal(res.steps[0].opKind, 'addColumn')
  }
})

test('Migration scenario 1 plans a lossless four-statement rebuild', () => {
  for (const [usePostgres, intType, suffix] of [[false, 'INTEGER', ' STRICT'], [true, 'BIGINT', '']]) {
    const res = planMigrationDemo(1, usePostgres)
    assertMigrationLive(res)
    assert.equal(res.isDestructive, false)
    assert.equal(res.statements.length, 4)
    assert.equal(res.steps.length, 1)
    assert.equal(res.steps[0].opKind, 'rebuildTable')
    assert.equal(res.steps[0].destructive, false)
    assert.deepEqual(res.hazards, ['tableCopy:items'])
    assert.equal(
      res.statements[0],
      `CREATE TABLE "leanquill_rebuild_items" ("id" ${intType} PRIMARY KEY NOT NULL, "name" TEXT UNIQUE NOT NULL, "sku" TEXT UNIQUE NOT NULL, "quantity" ${intType} NOT NULL, "origin" TEXT)${suffix}`,
    )
    assert.equal(
      res.statements[1],
      'INSERT INTO "leanquill_rebuild_items" ("id", "name", "sku", "quantity", "origin") SELECT "items"."id", "items"."name", "items"."sku", "items"."quantity", "items"."origin" FROM "items"',
    )
    assert.equal(res.statements[2], 'DROP TABLE "items"')
    assert.equal(res.statements[3], 'ALTER TABLE "leanquill_rebuild_items" RENAME TO "items"')
  }
})

test('Migration scenario 2 drops an unconstrained column and flags data loss', () => {
  for (const usePostgres of [false, true]) {
    const res = planMigrationDemo(2, usePostgres)
    assertMigrationLive(res)
    assert.equal(res.isDestructive, true)
    assert.deepEqual(res.statements, ['ALTER TABLE "items" DROP COLUMN "origin"'])
    assert.deepEqual(res.hazards, ['destructiveDrop:origin'])
    assert.equal(res.steps[0].opKind, 'dropColumn')
    assert.equal(res.steps[0].destructive, true)
  }
})

test('Migration scenario 3 rebuilds destructively for an incompatible NOT NULL column', () => {
  for (const [usePostgres, intType, suffix] of [[false, 'INTEGER', ' STRICT'], [true, 'BIGINT', '']]) {
    const res = planMigrationDemo(3, usePostgres)
    assertMigrationLive(res)
    assert.equal(res.isDestructive, true)
    assert.equal(res.statements.length, 2)
    assert.equal(res.statements[0], 'DROP TABLE "items"')
    assert.equal(
      res.statements[1],
      `CREATE TABLE "items" ("id" ${intType} PRIMARY KEY NOT NULL, "name" TEXT NOT NULL, "sku" TEXT UNIQUE NOT NULL, "origin" TEXT NOT NULL)${suffix}`,
    )
    assert.deepEqual(res.hazards, ['tableRebuild:items'])
    assert.equal(res.steps[0].opKind, 'recreateTable')
    assert.equal(res.steps[0].destructive, true)
  }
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

test('lone surrogates are replaced before text reaches the compiler', () => {
  assert.throws(() => checkIdentifier('a\ud83e'))
  const fields = wellFormed({ name: 'a\ud83e', other: '\udd8b🦋', flag: true, scenario: 2 })
  assert.deepEqual(fields, { name: 'a\ufffd', other: '\ufffd🦋', flag: true, scenario: 2 })
  assert.equal(checkIdentifier(fields.name).roundTripOk, true)
})

test('integer parameter and column labels follow the dialect', () => {
  for (const [usePostgres, intType] of [[false, 'INTEGER'], [true, 'BIGINT']]) {
    const res = compileUpsert('TEA-01', 'Sencha', 12n, 20n, usePostgres)
    assert.deepEqual(res.params.map(p => p.sqlType), ['TEXT', 'TEXT', intType, intType])
    assert.deepEqual(res.columns.map(c => c.sqlType), [intType, 'TEXT', 'TEXT', intType])
  }
})
