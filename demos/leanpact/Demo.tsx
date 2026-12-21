import { useEffect, useState, type CSSProperties } from 'react'
import { ArrowLeftRight, Check, ChevronDown, CircleCheck, CircleX, Info, LoaderCircle, RotateCcw } from 'lucide-react'
import { Button, ListBox, ListBoxItem, Popover, Select, SelectValue } from 'react-aria-components'
import { checkInput, InputError, runLean } from './engine'
import { PageHead, Section } from './Page'
import { extractRawJsonField } from './rawJson'
import './demo.css'

function order(quantity: Record<string, unknown>) {
  return JSON.stringify({
    type: 'object',
    properties: { quantity: { type: 'integer', ...quantity } },
    required: ['quantity'],
  }, null, 2)
}

const presets = [
  { name: 'Standard order', text: order({ minimum: 1, maximum: 10 }) },
  { name: 'Small order', text: order({ minimum: 1, maximum: 5 }) },
  { name: 'Bulk order', text: order({ minimum: 6, maximum: 50 }) },
  { name: 'No upper limit', text: order({ minimum: 1 }) },
  { name: 'Fixed packs', text: order({ enum: [2, 4, 8] }) },
  {
    name: 'Open user',
    text: JSON.stringify({
      type: 'object',
      properties: { id: { type: 'integer' } },
      required: ['id'],
    }, null, 2),
  },
  {
    name: 'User with optional nickname',
    text: JSON.stringify({
      type: 'object',
      properties: { id: { type: 'integer' }, nickname: { type: 'string' } },
      required: ['id'],
    }, null, 2),
  },
  {
    name: 'Closed user',
    text: JSON.stringify({
      type: 'object',
      properties: { id: { type: 'integer' } },
      required: ['id'],
      additionalProperties: false,
    }, null, 2),
  },
  {
    name: 'Integer > 0',
    text: JSON.stringify({ type: 'integer', exclusiveMinimum: 0 }, null, 2),
  },
  {
    name: 'Integer >= 1',
    text: JSON.stringify({ type: 'integer', minimum: 1 }, null, 2),
  },
  {
    name: 'Large integer (>= 2^53 + 1)',
    text: '{\n  "type": "integer",\n  "minimum": 9007199254740993\n}',
  },
  { name: 'Accept any value', text: 'true' },
  { name: 'Accept no values', text: 'false' },
]

type Result = 'compatible' | 'incompatible' | 'unknown' | 'error'
type Diagnostic = {
  keyword?: string
  schemaPointer: string | null
  reason: string
  actual?: unknown
  expected?: unknown
}
type Minimality = {
  proven: boolean
  metric: string
  cost: number
}
type Outcome = {
  result: Result
  message: string
  diagnostic?: Diagnostic
  minimality?: Minimality
  unsupported?: { old: string[], new: string[] }
}
type Report = {
  message: string
  change?: string
  forward?: Outcome
  reverse?: Outcome
  counterexampleText?: string
  reverseCounterexampleText?: string
}

const status: Record<Result, { text: string, tone: string }> = {
  compatible: { text: 'Backward compatible', tone: 'ok' },
  incompatible: { text: 'Breaking change', tone: 'err' },
  unknown: { text: 'Inconclusive', tone: 'warn' },
  error: { text: 'Could not compare', tone: 'err' },
}
const reverseStatus: Record<Result, string> = {
  compatible: 'Compatible', incompatible: 'Breaking change', unknown: 'Inconclusive', error: 'Could not compare',
}
const changes: Record<string, string> = {
  equivalent: 'Equivalent', widened: 'Widened', narrowed: 'Narrowed', incomparable: 'Incomparable',
  different: 'Different', unknown: 'Unknown', error: 'Not compared',
}
const sentence = (text: string) => {
  const s = text.replace(/\binstance(s?)\b/g, 'value$1')
  return s.charAt(0).toUpperCase() + s.slice(1)
}
const icons = { ok: CircleCheck, warn: Info, err: CircleX }

function explainDiagnostic(d: Diagnostic) {
  const { actual, expected, keyword } = d
  // Avoid quoting rounded bounds for integers outside JavaScript's safe range.
  const accurate = (n: unknown) => typeof n === 'number' && (!Number.isInteger(n) || Number.isSafeInteger(n))
  if (accurate(actual) && accurate(expected)) {
    if (keyword === 'maximum') return `${actual} is above the maximum ${expected}.`
    if (keyword === 'exclusiveMaximum') return `${actual} must be below ${expected}.`
    if (keyword === 'minimum') return `${actual} is below the minimum ${expected}.`
    if (keyword === 'exclusiveMinimum') return `${actual} must be above ${expected}.`
  }
  return `${sentence(d.reason)}.`
}

/** The line that holds the last object key of a JSON pointer, if the text shows each key in order. */
function pointerLine(text: string, pointer: string) {
  const keys = pointer.split('/').slice(1).filter(key => !/^\d+$/.test(key))
    .map(key => key.replaceAll('~1', '/').replaceAll('~0', '~'))
  const lines = text.split('\n')
  let line = 0
  for (const key of keys) {
    const pattern = JSON.stringify(key) + ':'
    const found = lines.findIndex((value, n) => n >= line && value.replace(/"\s+:/g, '":').includes(pattern))
    if (found < 0) return undefined
    line = found
  }
  return keys.length ? line : undefined
}

function SchemaSlot({ title, text, onChange, mark, tone }: {
  title: string
  text: string
  onChange: (value: string) => void
  mark?: number
  tone: 'err' | 'same'
}) {
  const selected = presets.findIndex(item => item.text === text)
  const lines = text.split('\n').length
  return <section className="fits-slot">
    <div className="fits-slot-head">
      <h2>{title}</h2>
      <Select aria-label={title + ' preset'} placeholder="Custom schema" selectedKey={selected < 0 ? null : selected}
        onSelectionChange={key => { if (typeof key === 'number') onChange(presets[key]!.text) }}>
        <Button className="fits-select">
          <SelectValue />
          <ChevronDown size={16} aria-hidden />
        </Button>
        <Popover className="fits-menu" placement="bottom start">
          <ListBox aria-label={title + ' preset'}>
            {presets.map(({ name }, index) =>
              <ListBoxItem key={name} id={index} textValue={name} className="fits-option">
                {({ isSelected }) => <>{name}{isSelected && <Check size={16} aria-hidden />}</>}
              </ListBoxItem>)}
          </ListBox>
        </Popover>
      </Select>
    </div>
    <div className="fits-editor" style={{ '--lines': lines, ...(mark !== undefined && { '--mark': mark }) } as CSSProperties}>
      {mark !== undefined && <div className="fits-band" data-tone={tone} aria-hidden />}
      <div className="fits-gutter" aria-hidden>
        {Array.from({ length: lines }, (_, n) => <span key={n}>{n + 1}</span>)}
      </div>
      <textarea aria-label={title} spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap="off"
        value={text} onChange={event => onChange(event.currentTarget.value)} />
    </div>
  </section>
}

function Verdict({ report, pending, inputError, onRetry }: { report: Report | null, pending: boolean, inputError: boolean, onRetry: () => void }) {
  if (!report) {
    return <div className="fits-verdict" data-tone="run">
      <div><h2 role="status"><LoaderCircle size={22} className="spin" aria-hidden />Comparing schemas</h2></div>
    </div>
  }
  const forward = report.forward
  const { text, tone } = status[forward?.result ?? 'error']
  const Icon = icons[tone as keyof typeof icons]
  const diagnostic = forward?.diagnostic
  return <div className="fits-verdict" data-tone={tone} data-pending={pending || undefined}>
    <div>
      <h2 role="status"><Icon size={22} aria-hidden />{text}</h2>
      <p>{sentence(forward?.message ?? report.message).replace(/\.?$/, '.')}</p>
      {diagnostic && <p className="fits-why">{explainDiagnostic(diagnostic)}</p>}
      {forward?.unsupported?.old.map((issue, i) => <p key={'old' + i} className="fits-why">Old schema: {issue}</p>)}
      {forward?.unsupported?.new.map((issue, i) => <p key={'new' + i} className="fits-why">New schema: {issue}</p>)}
      {!forward && !inputError && <Button className="btn sm fits-retry" onPress={onRetry}>Retry</Button>}
    </div>
    {report.counterexampleText !== undefined && <div className="fits-witness">
      <span>Accepted before, rejected now</span>
      <code>{report.counterexampleText}</code>
      {forward?.minimality?.proven && <small>Proved smallest counterexample</small>}
    </div>}
  </div>
}

export default function Demo() {
  const [oldText, setOld] = useState(presets[0]!.text)
  const [newText, setNew] = useState(presets[1]!.text)
  const [report, setReport] = useState<Report | null>(null)
  const [inputError, setInputError] = useState(false)
  const [pending, setPending] = useState(true)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    setPending(true)
    const timer = window.setTimeout(async () => {
      try {
        // JSON encoding would escape literal NULs before the worker checks the request.
        checkInput(oldText)
        checkInput(newText)
        const raw = await runLean(JSON.stringify([oldText, newText]))
        const parsed = JSON.parse(raw) as Report
        const reverseCounterexampleText = extractRawJsonField(raw, ['reverse', 'counterexample'])
        if (active) { setReport({ ...parsed, reverseCounterexampleText }); setInputError(false); setPending(false) }
      } catch (error) {
        if (active) {
          const isInput = error instanceof InputError
          setInputError(isInput)
          setReport({ message: isInput ? error.message : 'Could not run the comparison. Check your connection and retry.' })
          setPending(false)
        }
      }
    }, 400)
    return () => { active = false; window.clearTimeout(timer) }
  }, [oldText, newText, retry])

  const pointer = report?.forward?.diagnostic?.schemaPointer
  const reverse = report?.reverse?.result
  return <>
    <PageHead>
      <Button className="btn sm" onPress={() => { setOld(newText); setNew(oldText) }}>
        <ArrowLeftRight size={16} aria-hidden />Swap
      </Button>
      <Button className="btn sm" onPress={() => { setOld(presets[0]!.text); setNew(presets[1]!.text) }}>
        <RotateCcw size={16} aria-hidden />Reset
      </Button>
    </PageHead>
    <div aria-busy={pending}>
      <Verdict report={report} pending={pending} inputError={inputError} onRetry={() => setRetry(retry + 1)} />
    </div>
    <div className="fits-pair">
      <SchemaSlot title="Old schema" text={oldText} onChange={setOld} tone="same"
        mark={typeof pointer === 'string' ? pointerLine(oldText, pointer) : undefined} />
      <SchemaSlot title="New schema" text={newText} onChange={setNew} tone="err"
        mark={typeof pointer === 'string' ? pointerLine(newText, pointer) : undefined} />
    </div>
    {report?.change && reverse && <div className="fits-facts">
      <div><b>{changes[report.change] ?? sentence(report.change)}</b><span>{sentence(report.message).replace(/\.?$/, '.')}</span></div>
      <div>
        <b>New → old</b>
        <span className={'state ' + status[reverse].tone}>{reverseStatus[reverse]}</span>
        {report.reverseCounterexampleText !== undefined && <code className="fits-rev-code">{report.reverseCounterexampleText}</code>}
      </div>
    </div>}
    <div className="more fits-more">
      <Section title="Proved in Lean">
        <pre className="code">{`def Compatible (old new : Schema) : Prop :=
  ∀ v, Accepts old v → Accepts new v

theorem subsumes_sound {a b : Schema}
    (h : subsumes a b = true) : Compatible a b`}</pre>
        <p>Compatible means every value the old schema accepts is accepted by the new one, and subsumes_sound proves that the subsumption check implies it. A breaking change comes with a concrete value that the engine rechecks against both schemas.</p>
      </Section>
    </div>
  </>
}
