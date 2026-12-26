import { useMemo, useState } from 'react'
import { Button, Input, Label, Radio, RadioGroup, TextField } from 'react-aria-components'
import { Check, RotateCcw, ShieldCheck, X } from 'lucide-react'
import { PageHead, Section } from './Page'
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
  type CompileReport,
} from './quill-api'
import { wellFormed } from './text'
import './demo.css'

type Mode = 'select' | 'aggregate' | 'upsert' | 'mutate' | 'ddl' | 'migrations'
type DdlTarget = 'items' | 'notes' | 'index'

interface State {
  mode: Mode
  usePostgres: boolean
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
  aggMinTotal: string
  migrationScenario: number
  ddlTarget: DdlTarget
  ddlIndexUnique: boolean
  ddlIfNotExists: boolean
}

const initial: State = {
  mode: 'select',
  usePostgres: false,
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
  aggMinTotal: '10',
  migrationScenario: 0,
  ddlTarget: 'items',
  ddlIndexUnique: true,
  ddlIfNotExists: true,
}
const initialIdent = 'items "quoted"; --'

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
    label: 'GROUP BY',
    patch: { mode: 'aggregate', aggMinTotal: '10' },
  },
  {
    label: 'UPSERT',
    patch: { mode: 'upsert', sku: 'TEA-01', itemName: 'Sencha', quantity: '20', updateQty: '20' },
  },
  {
    label: 'Migrations',
    patch: { mode: 'migrations', migrationScenario: 1 },
  },
  {
    label: 'STRICT DDL',
    patch: { mode: 'ddl', ddlTarget: 'items', ddlIfNotExists: true },
  },
  {
    label: 'NOTES FK',
    patch: { mode: 'ddl', ddlTarget: 'notes', ddlIfNotExists: true },
  },
  {
    label: 'UNIQUE INDEX',
    patch: { mode: 'ddl', ddlTarget: 'index', ddlIndexUnique: true, ddlIfNotExists: true },
  },
]

const theorems = [
  {
    claim: 'An independent lexer recovers every SQL piece from rendered SQL text in either dialect.',
    code: `theorem lexPiecesWith_renderPiecesWith (d : Dialect) (ps : List SqlPiece)
    (hv : validPieces ps = true) :
    lexPiecesWith d (renderPiecesWith d ps) = some ps`,
  },
  {
    claim: 'An independent parser inverts emitStmtFor in every dialect, normalizing DDL column types.',
    code: `theorem parseStmtFor_emitStmtFor (d : Dialect) (stmt : RawStmt)
    (hv : validRawStmt stmt = true) :
    parseStmtFor d (emitStmtFor d stmt) = some (stmt.ddlNormFor d)`,
  },
  {
    claim: 'Replacing bound parameter values never alters the emitted SQL string in either dialect.',
    code: `theorem compileRawFor_erase_sql (d : Dialect) (stmt : RawStmt) :
    (compileRawFor d (eraseRawStmt stmt)).map (fun c => c.sql) =
      (compileRawFor d stmt).map (fun c => c.sql)`,
  },
  {
    claim: 'Placeholders are numbered contiguously 1, 2, ..., N with no gaps.',
    code: `theorem assignSlots_slots_numbered (toks : List SqlToken) :
    pieceSlots (assignSlots toks).1 =
      List.range' 1 (assignSlots toks).2.length`,
  },
  {
    claim: 'A planned table rebuild preserves every copied column value and satisfies the target schema.',
    code: `theorem planTableMigration_rebuild_preserves_data
    (name : String) (s t : Schema)
    (hs : validSchema s = true) (ht : validSchema t = true)
    (tableName tempName : String) (cols : Schema) (copyCols lostCols : List String)
    (hplan : .rebuildTable tableName tempName cols copyCols lostCols ∈
      planTableMigration name (some s) (some t)) :
    tableName = name ∧ tempName ≠ tableName ∧ cols = t ∧
      lostCols = lostColumns s copyCols ∧
      ∀ row, conforms s row = true →
        conforms t (rebuildRow s t copyCols row) = true ∧
        ∀ c ∈ s, c.name ∉ lostCols →
          Schema.cell t (rebuildRow s t copyCols row) c.name =
            Schema.cell s row c.name`,
  },
  {
    claim: 'Emitted migration DDL parses back to the operation and normalized columns in every dialect.',
    code: `theorem parseMigrationOpFor_emitMigrationOpFor (d : Dialect) (op : MigrationOp)
    (hv : validMigrationOp op = true) :
    parseMigrationOpFor d (emitMigrationOpFor d op) =
      some (op.ddlNormFor d)`,
  },
  {
    claim: 'Reported hazards mention data loss exactly for operations flagged as destructive.',
    code: `theorem classifyMigrationOp_destructive (op : MigrationOp) :
    (classifyMigrationOp op).any MigrationHazard.isDataLoss =
      op.isDestructive`,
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

function runCompile(state: State): CompileReport | null {
  if (state.mode === 'migrations') return null
  const pg = state.usePostgres
  if (state.mode === 'select') {
    if (state.useInList) {
      const skus = state.skusText
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
      return compileInList(skus, pg)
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
      pg,
    )
  }
  if (state.mode === 'aggregate') {
    return compileAggregate(parseInt64(state.aggMinTotal, 10n), pg)
  }
  if (state.mode === 'upsert') {
    return compileUpsert(
      state.sku,
      state.itemName,
      parseInt64(state.quantity, 0n),
      parseInt64(state.updateQty, 0n),
      pg,
    )
  }
  if (state.mode === 'mutate') {
    if (state.mutateKind === 'update') {
      return compileUpdate(state.sku, parseInt64(state.updateQty, 0n), pg)
    }
    return compileDelete(state.sku, pg)
  }
  if (state.ddlTarget === 'index') {
    return compileCreateIndex(state.ddlIndexUnique, state.ddlIfNotExists, pg)
  }
  return compileCreateTable(state.ddlTarget === 'notes', state.ddlIfNotExists, pg)
}

export default function Demo() {
  const [state, setState] = useState<State>(initial)
  const [identInput, setIdentInput] = useState(initialIdent)
  const edit = (patch: Partial<State>) => setState(old => ({ ...old, ...wellFormed(patch) }))
  // The compiler and the identifier check are independent, so neither reruns for the other's edits.
  const report = useMemo(() => runCompile(state), [state])
  const migrationReport = useMemo(() => state.mode === 'migrations'
    ? planMigrationDemo(state.migrationScenario, state.usePostgres)
    : null, [state])
  const identReport = useMemo(() => checkIdentifier(identInput), [identInput])
  const placeholder = state.usePostgres ? '$' : '?'
  const dialectLabel = state.usePostgres ? 'PostgreSQL' : 'SQLite'
  const active = report ?? migrationReport

  const baselineReport = useMemo(() => state.mode === 'select' && !state.useInList
    ? compileSelect(
      'Matcha',
      parseInt64(state.minQty, 0n),
      state.useLeftJoin,
      state.onlyMissingNotes,
      state.sortDesc,
      parseNat(state.limitVal, 10),
      state.useOffset,
      parseNat(state.offsetVal, 0),
      state.usePostgres,
    )
    : null, [state])

  const showsInvariance = baselineReport !== null
    && report !== null
    && state.nameFilter !== 'Matcha'
    && baselineReport.sql === report.sql

  const checks = report ? [
    { label: `lexPiecesWith round-trip (${String(report.pieceCount)} pieces)`, ok: report.lexRoundTripOk },
    { label: 'parseStmtFor round-trip', ok: report.parseRoundTripOk },
    { label: `${placeholder}1..${placeholder}N contiguous slots`, ok: report.slotsContiguous },
    { label: 'eraseRawStmt SQL invariant', ok: report.erasedSqlMatches },
    { label: 'No NUL bytes', ok: report.noNulBytes },
  ] : []

  const migrationChecks = migrationReport ? [
    { label: 'parseMigrationOpFor round-trip', ok: migrationReport.parseRoundTripOk },
    { label: 'lexPiecesWith round-trip', ok: migrationReport.lexRoundTripOk },
    { label: `${placeholder}1..${placeholder}N contiguous slots`, ok: migrationReport.slotsContiguous },
    { label: 'No NUL bytes', ok: migrationReport.noNulBytes },
  ] : []

  return <>
    <PageHead>
      <Button className="btn sm" onPress={() => { setState(initial); setIdentInput(initialIdent) }}>
        <RotateCcw size={16} aria-hidden />Reset
      </Button>
    </PageHead>

    <div className="quill-io">
      <div className="quill-in">
        <div className="field">
          <span className="label">SQL dialect</span>
          <RadioGroup
            className="seg"
            aria-label="SQL dialect"
            orientation="horizontal"
            value={state.usePostgres ? 'postgres' : 'sqlite'}
            onChange={v => edit({ usePostgres: v === 'postgres' })}
          >
            <Radio value="sqlite">SQLite (?1)</Radio>
            <Radio value="postgres">PostgreSQL ($1)</Radio>
          </RadioGroup>
        </div>

        <RadioGroup
          className="seg quill-modes"
          aria-label="Statement kind"
          orientation="horizontal"
          value={state.mode}
          onChange={v => edit({ mode: v as Mode })}
        >
          <Radio value="select">SELECT</Radio>
          <Radio value="aggregate">GROUP BY</Radio>
          <Radio value="upsert">UPSERT</Radio>
          <Radio value="mutate">DML</Radio>
          <Radio value="ddl">DDL</Radio>
          <Radio value="migrations">Migrations</Radio>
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

        {state.mode === 'aggregate' && <>
          <TextField className="field" value={state.aggMinTotal} onChange={aggMinTotal => edit({ aggMinTotal })}>
            <Label>HAVING threshold (<code>SUM(quantity) &gt;= Int64</code>)</Label>
            <Input className="input" inputMode="numeric" maxLength={24} />
          </TextField>
          <p className="quill-note">
            Groups by <code>items.name</code>, projects <code>COUNT(*)</code> as <code>Int64</code> and
            <code>SUM(quantity)</code> as <code>Option Int64</code>.
          </p>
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
            aria-label="DDL object"
            orientation="horizontal"
            value={state.ddlTarget}
            onChange={v => edit({ ddlTarget: v as DdlTarget })}
          >
            <Radio value="items">items</Radio>
            <Radio value="notes">notes</Radio>
            <Radio value="index">index</Radio>
          </RadioGroup>
          {state.ddlTarget === 'index' && (
            <div className="quill-checks">
              <label className="quill-check">
                <input
                  type="checkbox"
                  checked={state.ddlIndexUnique}
                  onChange={e => edit({ ddlIndexUnique: e.target.checked })}
                />
                <span>Emit <code>UNIQUE</code></span>
              </label>
            </div>
          )}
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
          {state.ddlTarget === 'notes' && (
            <p className="quill-note">
              Foreign key <code>REFERENCES "items" ("id") ON DELETE CASCADE</code> is emitted and parsed back by the Lean parser.
            </p>
          )}
          {state.ddlTarget === 'index' && (
            <p className="quill-note">
              Index columns <code>name</code> and <code>quantity</code> are checked against the <code>items</code> schema at elaboration time.
            </p>
          )}
        </>}

        {state.mode === 'migrations' && <>
          <RadioGroup
            className="seg quill-modes"
            aria-label="Migration scenario"
            orientation="horizontal"
            value={String(state.migrationScenario)}
            onChange={v => edit({ migrationScenario: Number(v) })}
          >
            <Radio value="0">Add column</Radio>
            <Radio value="1">Lossless rebuild</Radio>
            <Radio value="2">Drop column</Radio>
            <Radio value="3">NOT NULL rebuild</Radio>
          </RadioGroup>
          <p className="quill-note">
            The planner chooses <code>ALTER TABLE</code>, a four-statement row-copying rebuild, or a destructive recreate,
            then classifies every hazard.
          </p>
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
          <h2>{state.mode === 'migrations' ? `Planned ${dialectLabel} migration` : `Compiled ${dialectLabel} statement`}</h2>
          {active?.ok ? (
            <span className="state ok" aria-live="polite" aria-atomic="true">
              <ShieldCheck size={16} aria-hidden />Compiled & verified
            </span>
          ) : (
            <span className="state err" aria-live="polite" aria-atomic="true">
              <X size={16} aria-hidden />{active?.error || 'Compilation failed'}
            </span>
          )}
        </div>

        {report && <>
          <pre className="term">{report.sql || report.error}</pre>

          {showsInvariance && (
            <div className="quill-invariance">
              <strong>Parameter invariance:</strong> SQL text is byte-for-byte identical to the baseline query with <code>name = "Matcha"</code>. User input stays in <code>{placeholder}1</code>, so prepared-statement caching keyed by <code>sql</code> hits directly.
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
                        <td className="mono">{placeholder}{String(p.slot)}</td>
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
        </>}

        {migrationReport && <>
          <div className="quill-migration-meta">
            <span className={`quill-tag ${migrationReport.isDestructive ? 'danger' : 'safe'}`}>
              {migrationReport.isDestructive ? 'Destructive' : 'Non-destructive'}
            </span>
            <span className="quill-migration-label">{migrationReport.label}</span>
          </div>

          {migrationReport.hazards.length > 0 && (
            <div className="quill-badges" aria-label="Migration hazards">
              {migrationReport.hazards.map((hazard, index) => (
                <span key={`${hazard}-${String(index)}`} className="quill-badge warn">{hazard}</span>
              ))}
            </div>
          )}

          <pre className="term">
            {migrationReport.statements.map(statement => `${statement};`).join('\n')}
          </pre>

          <div className="quill-badges" aria-label="Live Lean migration checks">
            {migrationChecks.map(check => (
              <span key={check.label} className={`quill-badge ${check.ok ? 'ok' : 'err'}`}>
                {check.ok ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
                {check.label}
              </span>
            ))}
          </div>

          <div className="quill-sub">
            <h3>Planned operations ({migrationReport.steps.length})</h3>
            <table className="quill-table">
              <thead>
                <tr>
                  <th>Operation</th>
                  <th>Statements</th>
                  <th>Hazards</th>
                  <th>Risk</th>
                </tr>
              </thead>
              <tbody>
                {migrationReport.steps.map((step, index) => (
                  <tr key={`${step.opKind}-${String(index)}`}>
                    <td className="mono">{step.opKind}</td>
                    <td className="mono">{String(step.statements.length)}</td>
                    <td className="mono">{step.hazards.length === 0 ? 'none' : step.hazards.join(', ')}</td>
                    <td>
                      <span className={`quill-tag ${step.destructive ? 'danger' : 'safe'}`}>
                        {step.destructive ? 'destructive' : 'safe'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>}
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
        <TextField className="field" value={identInput} onChange={value => setIdentInput(wellFormed({ value }).value)}>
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
        SQLite silently turns an unknown double-quoted identifier into a string literal, and treats skipped bind slots as <code>NULL</code>. leanquill checks column names, types, and <code>LEFT JOIN</code> nullability in Lean before lowering to a first-order AST where every column reference is table-qualified, every value becomes a contiguous parameter in the selected dialect, and both the lexer and parser invert the emitted SQL. Switch between SQLite and PostgreSQL to see <code>?1</code> become <code>$1</code> and <code>STRICT</code> DDL become <code>BIGINT</code>. The migration planner reuses the same token pipeline for <code>ALTER TABLE</code>, indexes, and four-statement table rebuilds that copy every preserved row.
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
