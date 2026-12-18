import { useEffect, useState } from 'react'
import { Button, Label, Switch, TextArea, TextField } from 'react-aria-components'
import { ArrowRight, CircleCheck, CircleX, RotateCcw } from 'lucide-react'
import { runLean } from './engine'
import source from './DemoBridge.lean?raw'
import './demo.css'

const fields = ['name', 'age', 'admin'] as const
type Field = (typeof fields)[number]
type Result = { value: Record<Field, string | number | boolean> }
  | { errors: { loc: (string | number)[]; code: string; msg: string }[] }

const models = source.split('\n\n').filter(section => section.startsWith('model '))
const examples = [
  { title: 'Coercion', text: '{\n  "name": "Ada",\n  "age": "18"\n}' },
  { title: 'Valid user', text: '{\n  "name": "Mina",\n  "age": 120,\n  "admin": true\n}' },
  { title: 'Three errors', text: '{\n  "name": "",\n  "age": 17,\n  "admin": "yes"\n}' },
]

function Outcome({ result, input }: { result: Result; input: string }) {
  if ('errors' in result) {
    return <>
      <h3 className="dantic-status dantic-invalid">
        <CircleX size={22} aria-hidden />
        {result.errors.length} validation {result.errors.length === 1 ? 'error' : 'errors'}
      </h3>
      <ul className="dantic-items">
        {result.errors.map(error =>
          <li key={error.loc.join('.') + error.code}>
            <div className="dantic-line">
              <strong>{error.loc.join('.') || 'Input'}</strong>
              <code className="dantic-invalid">{error.code}</code>
            </div>
            <p>{error.msg}</p>
          </li>
        )}
      </ul>
    </>
  }

  // Compare accepted values for display only. Lean decides whether the text is valid.
  let original: Partial<Record<Field, unknown>> | undefined
  try { original = JSON.parse(input) } catch { /* The parsers can accept different syntax. */ }
  return <>
    <h3 className="dantic-status"><CircleCheck size={22} aria-hidden /> Accepted</h3>
    <ul className="dantic-items">
      {fields.map(field => {
        const from = JSON.stringify(original?.[field]) ?? 'Omitted'
        const output = JSON.stringify(result.value[field])
        const changed = original && from !== output
        return <li key={field} className="dantic-line">
          <strong>{field}</strong>
          <div className="dantic-values">
            {changed && <><code>{from}</code><ArrowRight size={15} aria-label="becomes" /></>}
            <code>{output}</code>
            {changed && <span>{from === 'Omitted' ? 'Default' : 'Coerced'}</span>}
          </div>
        </li>
      })}
    </ul>
    <div className="dantic-output">
      <h3 className="label">Validated JSON</h3>
      <pre><code>{JSON.stringify(result.value, null, 2)}</code></pre>
    </div>
  </>
}

export default function Demo() {
  const [input, setInput] = useState(examples[0].text)
  const [strict, setStrict] = useState(false)
  const [attempt, retry] = useState(0)
  const request = (strict ? '1' : '0') + input
  const [response, setResponse] = useState<{ request: string; result?: Result }>()

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const result: Result = JSON.parse(await runLean(request))
        if (!cancelled) setResponse({ request, result })
      } catch {
        if (!cancelled) setResponse({ request })
      }
    }, 180)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [request, attempt])

  return <div className="dantic-demo">
    <section className="panel dantic-controls">
      <div className="dantic-head">
        <h2 className="label">Try a model</h2>
        <Button className="dantic-reset" onPress={() => { setInput(examples[0].text); setStrict(false) }}>
          <RotateCcw size={14} aria-hidden /> Reset
        </Button>
      </div>
      <div className="dantic-options">
        {examples.map(example =>
          <Button key={example.title} className="dantic-option" onPress={() => setInput(example.text)}>
            {example.title}
          </Button>
        )}
      </div>
      <TextField className="dantic-field" value={input} onChange={setInput}>
        <Label>JSON input</Label>
        <TextArea rows={7} spellCheck={false} autoCapitalize="off" autoCorrect="off" />
      </TextField>
      <Switch className="dantic-switch" isSelected={strict} onChange={setStrict}>
        <span aria-hidden /> Strict mode
      </Switch>
      <p className="dantic-hint">Strict mode rejects quoted numbers and booleans.</p>
    </section>
    <section className="panel dantic-result" aria-live="polite" aria-atomic="true">
      <h2 className="label">Validation result</h2>
      {response?.request !== request ? <p className="dantic-hint">Validating in your browser…</p>
        : response.result ? <Outcome result={response.result} input={input} />
        : <>
            <p className="dantic-hint">The validator could not run. Check your connection and retry.</p>
            <Button className="btn" onPress={() => { setResponse(undefined); retry(n => n + 1) }}>Retry</Button>
          </>}
    </section>
    <section className="panel dantic-source">
      <h2 className="label">Lean model</h2>
      <pre><code>{models[strict ? 1 : 0]}</code></pre>
      <p className="dantic-hint">Leandantic v0.1.0 validates your JSON locally as you type.</p>
    </section>
  </div>
}
