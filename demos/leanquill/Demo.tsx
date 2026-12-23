import { useState } from 'react'
import { Button, Input, Label, Radio, RadioGroup, TextField } from 'react-aria-components'
import { Check, RotateCcw, ShieldCheck, X } from 'lucide-react'
import { PageHead, Section } from './Page'
import {
  checkIdentifier,
  compileCreateTable,
  compileDelete,
  compileInList,
  compileSelect,
  compileUpdate,
  compileUpsert,
  type CompileReport,
} from './quill-api'
import './demo.css'

type Mode = 'select' | 'upsert' | 'mutate' | 'ddl'

interface State {
  mode: Mode
  nameFilter: string
  minQty: string
  useLeftJoin: boolean
  onlyMissingNotes: boolean
  sortDesc: boolean
  limitVal: string
  useOffset: boolean
  offsetVal: string
  useInList: boolean
  skusText: string
  sku: string
  itemName: string
  quantity: string
  updateQty: string
  mutateKind: 'update' | 'delete'
  ddlNotes: boolean
  ddlIfNotExists: boolean
  identInput: string
}

const initial: State = {
  mode: 'select',
  nameFilter: 'Matcha',
  minQty: '1',
  useLeftJoin: true,
  onlyMissingNotes: false,
  sortDesc: false,
  limitVal: '10',
  useOffset: false,
  offsetVal: '0',
  useInList: false,
  skusText: 'TEA-01, TEA-02',
  sku: 'TEA-01',
  itemName: 'Sencha',
  quantity: '12',
  updateQty: '20',
  mutateKind: 'update',
  ddlNotes: false,
  ddlIfNotExists: true,
  identInput: 'items "quoted"; --',
}

const presets: { label: string, patch: Partial<State> }[] = [
  {
    label: 'LEFT JOIN',
    patch: {
      mode: 'select',
      useInList: false,
      nameFilter: 'Matcha',
      minQty: '1',
      useLeftJoin: true,
      onlyMissingNotes: false,
      sortDesc: false,
      limitVal: '10',
      useOffset: false,
    },
  },
  {
    label: 'SQLi payload',
    patch: {
      mode: 'select',
      useInList: false,
      nameFilter: "Sencha'; DROP TABLE items; --",
      minQty: '1',
      useLeftJoin: true,
      onlyMissingNotes: false,
      sortDesc: false,
      limitVal: '10',
      useOffset: false,
    },
  },
  {
    label: 'INNER JOIN',
    patch: {
      mode: 'select',
      useInList: false,
      nameFilter: 'Sencha',
      minQty: '5',
      useLeftJoin: false,
      onlyMissingNotes: false,
      sortDesc: true,
      limitVal: '20',
      useOffset: true,
      offsetVal: '5',
    },
  },
  {
    label: 'Empty IN list',
    patch: { mode: 'select', useInList: true, skusText: '' },
  },
  {
    label: 'UPSERT',
    patch: { mode: 'upsert', sku: 'TEA-01', itemName: 'Sencha', quantity: '20', updateQty: '20' },
  },
  {
    label: 'STRICT DDL',
    patch: { mode: 'ddl', ddlNotes: false, ddlIfNotExists: true },
  },
]

const theorems = [
  {
    claim: 'An independent lexer recovers every SQL piece from rendered SQL text.',
    code: `theorem lexPieces_renderPieces (ps : List SqlPiece)
    (hv : validPieces ps = true) :
    lexPieces (renderPieces ps) = some ps`,
  },
  {
    claim: 'An independent parser requiring qualified "alias"."col" references inverts emitStmt.',
    code: `theorem parseStmt_emitStmt (stmt : RawStmt)
    (hv : validRawStmt stmt = true) :
    parseStmt (emitStmt stmt) = some stmt.sqliteDdlNorm`,
  },
  {
    claim: 'Replacing bound parameter values never alters the emitted SQL string.',
    code: `theorem compileRaw_erase_sql (stmt : RawStmt) :
    (compileRaw (eraseRawStmt stmt)).map (·.sql) =
      (compileRaw stmt).map (·.sql)`,
  },
  {
    claim: 'Placeholders are numbered contiguously ?1, ?2, ..., ?N with no gaps.',
    code: `theorem assignSlots_slots_numbered (toks : List SqlToken) :
    pieceSlots (assignSlots toks).1 =
      List.range' 1 (assignSlots toks).2.length`,
  },
  {
    claim: 'Double-quoted SQL identifier escaping round-trips for every string.',
    code: `theorem unquoteIdent_quoteIdent (s : String) :
    unquoteIdent (quoteIdent s).toList = some (s, [])`,
  },
  {
    claim: 'Row decoding inverts row encoding and rejects NULL on NOT NULL columns.',
    code: `theorem decodeRow_encodeRow (s : Schema) (r : Row s) :
    decodeRow s (encodeRow s r) = .ok r`,
  },
]

function parseInt64(raw: string, fallback: bigint): bigint {
  const trimmed = raw.trim()
  if (!/^-?\d+$/.test(trimmed)) return fallback
  const n = BigInt(trimmed)
  const min = -(1n << 63n)
  const max = (1n << 63n) - 1n
  if (n < min) return min
  if (n > max) return max
  return n
}

function parseNat(raw: string, fallback: number): number {
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return fallback
  return Math.min(100000, Number(trimmed))
}

function runCompile(state: State): CompileReport {
  if (state.mode === 'select') {
    if (state.useInList) {
      const skus = state.skusText
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
      return compileInList(skus)
    }
    return compileSelect(
      state.nameFilter,
      parseInt64(state.minQty, 0n),
      state.useLeftJoin,
      state.onlyMissingNotes,
      state.sortDesc,
      parseNat(state.limitVal, 10),
      state.useOffset,
      parseNat(state.offsetVal, 0),
    )
  }
  if (state.mode === 'upsert') {
    return compileUpsert(
      state.sku,
      state.itemName,
      parseInt64(state.quantity, 0n),
      parseInt64(state.updateQty, 0n),
    )
  }
  if (state.mode === 'mutate') {
    if (state.mutateKind === 'update') {
      return compileUpdate(state.sku, parseInt64(state.updateQty, 0n))
    }
    return compileDelete(state.sku)
  }
  return compileCreateTable(state.ddlNotes, state.ddlIfNotExists)
}

export default function Demo() {
  const [state, setState] = useState<State>(initial)
  const edit = (patch: Partial<State>) => setState(old => ({ ...old, ...patch }))
  const report = runCompile(state)
  const identReport = checkIdentifier(state.identInput)

  const baselineReport = state.mode === 'select' && !state.useInList
    ? compileSelect(
      'Matcha',
      parseInt64(state.minQty, 0n),
      state.useLeftJoin,
      state.onlyMissingNotes,
      state.sortDesc,
      parseNat(state.limitVal, 10),
      state.useOffset,
      parseNat(state.offsetVal, 0),
    )
    : null

  const showsInvariance = baselineReport !== null
    && state.nameFilter !== 'Matcha'
    && baselineReport.sql === report.sql

  const checks = [
    { label: `lexPieces round-trip (${String(report.pieceCount)} pieces)`, ok: report.lexRoundTripOk },
    { label: 'parseStmt round-trip', ok: report.parseRoundTripOk },
    { label: '?1..?N contiguous slots', ok: report.slotsContiguous },
    { label: 'eraseRawStmt SQL invariant', ok: report.erasedSqlMatches },
    { label: 'No NUL bytes', ok: report.noNulBytes },
  ]

  return <>
    <PageHead>
      <Button className="btn sm" onPress={() => setState(initial)}>
        <RotateCcw size={16} aria-hidden />Reset
      </Button>
    </PageHead>

    <div className="quill-io">
      <div className="quill-in">
        <RadioGroup
          className="seg"
          aria-label="Statement kind"
          orientation="horizontal"
          value={state.mode}
          onChange={v => edit({ mode: v as Mode })}
        >
          <Radio value="select">SELECT</Radio>
          <Radio value="upsert">UPSERT</Radio>
          <Radio value="mutate">DML</Radio>
          <Radio value="ddl">DDL</Radio>
        </RadioGroup>

        {state.mode === 'select' && <>
          <div className="quill-checks">
            <label className="quill-check">
              <input
                type="checkbox"
                checked={state.useInList}
                onChange={e => edit({ useInList: e.target.checked })}
              />
              <span>Filter by SKU list (<code>Expr.inListOf</code>)</span>
            </label>
          </div>

          {state.useInList ? (
            <TextField className="field" value={state.skusText} onChange={skusText => edit({ skusText })}>
              <Label>SKUs (comma-separated, empty emits FALSE)</Label>
              <Input className="input" placeholder="TEA-01, TEA-02" maxLength={200} />
            </TextField>
          ) : <>
            <TextField className="field" value={state.nameFilter} onChange={nameFilter => edit({ nameFilter })}>
              <Label>Item name parameter (<code>items.name ==.</code>)</Label>
              <Input className="input" maxLength={160} />
            </TextField>

            <div className="quill-row">
              <TextField className="field" value={state.minQty} onChange={minQty => edit({ minQty })}>
                <Label>Min quantity (<code>Int64</code>)</Label>
                <Input className="input" inputMode="numeric" maxLength={24} />
              </TextField>
              <TextField className="field" value={state.limitVal} onChange={limitVal => edit({ limitVal })}>
                <Label>LIMIT</Label>
                <Input className="input" inputMode="numeric" maxLength={8} />
              </TextField>
            </div>

            <RadioGroup
              className="seg"
              aria-label="Join kind"
              orientation="horizontal"
              value={state.useLeftJoin ? 'left' : 'inner'}
              onChange={v => edit({ useLeftJoin: v === 'left' })}
            >
              <Radio value="left">LEFT JOIN</Radio>
              <Radio value="inner">INNER JOIN</Radio>
            </RadioGroup>

            <div className="quill-checks">
              <label className="quill-check">
                <input
                  type="checkbox"
                  checked={state.onlyMissingNotes}
                  onChange={e => edit({ onlyMissingNotes: e.target.checked })}
                />
                <span>Only items without notes (<code>IS NULL</code>)</span>
              </label>
              <label className="quill-check">
                <input
                  type="checkbox"
                  checked={state.sortDesc}
                  onChange={e => edit({ sortDesc: e.target.checked })}
                />
                <span>Sort by <code>items.id DESC</code></span>
              </label>
              <label className="quill-check">
                <input
                  type="checkbox"
                  checked={state.useOffset}
                  onChange={e => edit({ useOffset: e.target.checked })}
                />
                <span>Include <code>OFFSET</code> (bundled with <code>LIMIT</code>)</span>
              </label>
            </div>

            {state.useOffset && (
              <TextField className="field" value={state.offsetVal} onChange={offsetVal => edit({ offsetVal })}>
                <Label>OFFSET</Label>
                <Input className="input" inputMode="numeric" maxLength={8} />
              </TextField>
            )}
          </>}
        </>}

        {state.mode === 'upsert' && <>
          <TextField className="field" value={state.sku} onChange={sku => edit({ sku })}>
            <Label>SKU (<code>UNIQUE</code> conflict key)</Label>
            <Input className="input" maxLength={64} />
          </TextField>
          <TextField className="field" value={state.itemName} onChange={itemName => edit({ itemName })}>
            <Label>Item name</Label>
            <Input className="input" maxLength={120} />
          </TextField>
          <div className="quill-row">
            <TextField className="field" value={state.quantity} onChange={quantity => edit({ quantity })}>
              <Label>Insert quantity</Label>
              <Input className="input" inputMode="numeric" maxLength={24} />
            </TextField>
            <TextField className="field" value={state.updateQty} onChange={updateQty => edit({ updateQty })}>
              <Label>On conflict quantity</Label>
              <Input className="input" inputMode="numeric" maxLength={24} />
            </TextField>
          </div>
        </>}

        {state.mode === 'mutate' && <>
          <RadioGroup
            className="seg"
            aria-label="DML operation"
            orientation="horizontal"
            value={state.mutateKind}
            onChange={v => edit({ mutateKind: v === 'delete' ? 'delete' : 'update' })}
          >
            <Radio value="update">UPDATE</Radio>
            <Radio value="delete">DELETE</Radio>
          </RadioGroup>
          <TextField className="field" value={state.sku} onChange={sku => edit({ sku })}>
            <Label>Target SKU (<code>WHERE</code>)</Label>
            <Input className="input" maxLength={64} />
          </TextField>
          {state.mutateKind === 'update' && (
            <TextField className="field" value={state.updateQty} onChange={updateQty => edit({ updateQty })}>
              <Label>New quantity (<code>SET</code>)</Label>
              <Input className="input" inputMode="numeric" maxLength={24} />
            </TextField>
          )}
        </>}

        {state.mode === 'ddl' && <>
          <RadioGroup
            className="seg"
            aria-label="Table schema"
            orientation="horizontal"
            value={state.ddlNotes ? 'notes' : 'items'}
            onChange={v => edit({ ddlNotes: v === 'notes' })}
          >
            <Radio value="items">items</Radio>
            <Radio value="notes">notes</Radio>
          </RadioGroup>
          <div className="quill-checks">
            <label className="quill-check">
              <input
                type="checkbox"
                checked={state.ddlIfNotExists}
                onChange={e => edit({ ddlIfNotExists: e.target.checked })}
              />
              <span>Emit <code>IF NOT EXISTS</code></span>
            </label>
          </div>
        </>}

        <div className="quill-try" role="group" aria-label="Examples">
          <span className="label">Try</span>
          {presets.map(preset => (
            <Button key={preset.label} className="btn sm" onPress={() => edit(preset.patch)}>
              {preset.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="quill-out">
        <div className="quill-head">
          <h2>Compiled SQLite statement</h2>
          {report.ok ? (
            <span className="state ok" aria-live="polite" aria-atomic="true">
              <ShieldCheck size={16} aria-hidden />Compiled & verified
            </span>
          ) : (
            <span className="state err" aria-live="polite" aria-atomic="true">
              <X size={16} aria-hidden />{report.error}
            </span>
          )}
        </div>

        <pre className="term">{report.sql || report.error}</pre>

        {showsInvariance && (
          <div className="quill-invariance">
            <strong>Parameter invariance:</strong> SQL text is byte-for-byte identical to the baseline query with <code>name = "Matcha"</code>. User input stays in <code>?1</code>, so prepared-statement caching keyed by <code>sql</code> hits directly.
          </div>
        )}

        <div className="quill-badges" aria-label="Live Lean round-trip checks">
          {checks.map(check => (
            <span key={check.label} className={`quill-badge ${check.ok ? 'ok' : 'err'}`}>
              {check.ok ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
              {check.label}
            </span>
          ))}
        </div>

        <div className="quill-grid">
          <div className="quill-sub">
            <h3>Bound parameters ({report.params.length})</h3>
            {report.params.length === 0 ? (
              <p className="quill-empty">No bound parameters for this statement.</p>
            ) : (
              <table className="quill-table">
                <thead>
                  <tr>
                    <th>Slot</th>
                    <th>Type</th>
                    <th>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {report.params.map(p => (
                    <tr key={String(p.slot)}>
                      <td className="mono">?{String(p.slot)}</td>
                      <td className="mono">{p.sqlType}</td>
                      <td className="mono">{p.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="quill-sub">
            <h3>Typed output schema ({report.columns.length})</h3>
            {report.columns.length === 0 ? (
              <p className="quill-empty">DDL statement returns no rows.</p>
            ) : (
              <table className="quill-table">
                <thead>
                  <tr>
                    <th>Column</th>
                    <th>Lean type</th>
                    <th>Nullability</th>
                  </tr>
                </thead>
                <tbody>
                  {report.columns.map(col => (
                    <tr key={col.name}>
                      <td className="mono">{col.name}</td>
                      <td className="mono">{col.leanType}</td>
                      <td>
                        <span className={`quill-tag ${col.nullable ? 'null' : ''}`}>
                          {col.nullable ? 'NULL' : 'NOT NULL'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>

    <div className="quill-ident">
      <div className="quill-head">
        <h2>Identifier quoting round-trip (<code>quoteIdent</code> / <code>unquoteIdent</code>)</h2>
        <span className={`state ${identReport.valid ? 'ok' : 'err'}`}>
          {identReport.valid ? <Check size={16} aria-hidden /> : <X size={16} aria-hidden />}
          {identReport.valid ? 'Valid identifier' : 'Rejected (empty or contains NUL)'}
        </span>
      </div>
      <div className="quill-ident-io">
        <TextField className="field" value={state.identInput} onChange={identInput => edit({ identInput })}>
          <Label>SQL table or column identifier</Label>
          <Input className="input" maxLength={120} />
        </TextField>
        <div className="quill-ident-out">
          <pre className="code">quoted:  {identReport.quoted}{'\n'}decoded: {identReport.decoded}{'\n'}round-trip exact: {String(identReport.roundTripOk)}</pre>
        </div>
      </div>
    </div>

    <div className="prose">
      <h2>Why two compiler layers</h2>
      <p>
        SQLite silently turns an unknown double-quoted identifier into a string literal, and treats skipped bind slots as <code>NULL</code>. leanquill checks column names, types, and <code>LEFT JOIN</code> nullability in Lean before lowering to a first-order AST where every column reference is table-qualified, every value becomes a contiguous <code>?1..?N</code> parameter, and both the lexer and parser invert the emitted SQL. Switch between <code>LEFT JOIN</code> and <code>INNER JOIN</code> above to watch <code>note_id</code> flip between <code>Option Int64</code> and <code>Int64</code>.
      </p>
    </div>

    <div className="quill-proofs">
      <Section title="Proved in Lean">
        <ul>
          {theorems.map(({ claim, code }) => (
            <li key={claim}>
              <p>{claim}</p>
              <pre className="code">{code}</pre>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  </>
}
