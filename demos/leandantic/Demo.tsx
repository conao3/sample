import { useEffect, useState } from 'react'
import { Button, Label, Switch, TextArea, TextField } from 'react-aria-components'
import { ArrowRight, CircleCheck, CircleX, LoaderCircle, RotateCcw } from 'lucide-react'
import { InputError, runLean } from './engine'
import { parseSubmitted } from './submitted'
import { PageHead, Section } from './Page'
import source from './DemoBridge.lean?raw'
import './demo.css'

const fields = ['name', 'age', 'admin'] as const
type Field = (typeof fields)[number]
type Issue = { loc: (string | number)[], code: string, msg: string }
type Result = { value: Record<Field, string | number | boolean> } | { errors: Issue[] }

const models = source.split('\n\n').filter(section => section.startsWith('model '))
const proofs = source.split('\n').filter(line => line.startsWith('example '))
const examples = [
  { title: 'Coercion', text: '{\n  "name": "Ada",\n  "age": "18"\n}' },
  { title: 'Valid user', text: '{\n  "name": "Mina",\n  "age": 120,\n  "admin": true\n}' },
  { title: 'Three errors', text: '{\n  "name": "",\n  "age": 17,\n  "admin": "yes"\n}' },
]

function Outcome({ result, input }: { result: Result, input: string }) {
  // Show the submitted values for comparison only. Lean decides whether the text is valid.
  let original: Partial<Record<Field, unknown>> | undefined
  try { original = parseSubmitted(input) } catch { /* The parsers can accept different syntax. */ }
  const given = (field: Field) => original && typeof original === 'object' && field in original
    ? JSON.stringify(original[field]) : undefined

  if ('errors' in result) {
    const general = result.errors.filter(issue => !fields.includes(issue.loc[0] as Field))
    return <>
      <h2 className="dantic-status" data-tone="err" aria-live="polite" aria-atomic="true">
        <CircleX size={22} aria-hidden />
        {result.errors.length} validation {result.errors.length === 1 ? 'error' : 'errors'}
      </h2>
      <table className="dantic-table">
        <tbody>
          {general.map((issue, i) => <tr key={issue.code + '-' + issue.loc.join('.') + '-' + i}>
            <th scope="row">{issue.loc.join('.') || 'Input'}</th>
            <td><code className="dantic-code">{issue.code}</code><p>{issue.msg}</p></td>
          </tr>)}
          {general.length < result.errors.length && fields.map(field => {
            const issues = result.errors.filter(issue => issue.loc[0] === field)
            return <tr key={field}>
              <th scope="row">{field}</th>
              <td>
                {issues.length === 0 && <span className="dantic-value"><code>{given(field) ?? 'Omitted'}</code></span>}
                {issues.map((issue, i) => <div key={issue.code + '-' + i}>
                  <span className="dantic-value"><code>{given(field) ?? 'Omitted'}</code><code className="dantic-code">{issue.code}</code></span>
                  <p>{issue.msg}</p>
                </div>)}
              </td>
            </tr>
          })}
        </tbody>
      </table>
    </>
  }

  return <>
    <h2 className="dantic-status" data-tone="ok" aria-live="polite" aria-atomic="true"><CircleCheck size={22} aria-hidden />Accepted</h2>
    <table className="dantic-table">
      <tbody>
        {fields.map(field => {
          const from = given(field)
          const output = JSON.stringify(result.value[field])
          const changed = original !== undefined && from !== output
          return <tr key={field}>
            <th scope="row">{field}</th>
            <td>
              <span className="dantic-value">
                {changed && <><code>{from ?? 'Omitted'}</code><ArrowRight size={16} aria-label="becomes" /></>}
                <code>{output}</code>
                {changed && <span>{from === undefined ? 'Default' : 'Coerced'}</span>}
              </span>
            </td>
          </tr>
        })}
      </tbody>
    </table>
    <div className="dantic-output">
      <h3>Validated JSON</h3>
      <pre className="code">{JSON.stringify(result.value, null, 2)}</pre>
    </div>
  </>
}

export default function Demo() {
  const [input, setInput] = useState(examples[0]!.text)
  const [strict, setStrict] = useState(false)
  const [attempt, retry] = useState(0)
  const request = (strict ? '1' : '0') + input
  const [response, setResponse] = useState<{ request: string, result?: Result, inputError?: string }>()

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const result: Result = JSON.parse(await runLean(request))
        if (!cancelled) setResponse({ request, result })
      } catch (error) {
        if (!cancelled) setResponse({ request, inputError: error instanceof InputError ? error.message : undefined })
      }
    }, 180)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [request, attempt])

  const model = strict ? 1 : 0
  return <>
    <PageHead>
      <Button className="btn sm" onPress={() => { setInput(examples[0]!.text); setStrict(false) }}>
        <RotateCcw size={16} aria-hidden />Reset
      </Button>
    </PageHead>
    <div className="dantic-io">
      <div className="dantic-in">
        <div className="dantic-try">
          <span className="label">Try</span>
          {examples.map(example =>
            <Button key={example.title} className="btn sm" onPress={() => setInput(example.text)}>{example.title}</Button>)}
        </div>
        <TextField className="field dantic-field" value={input} onChange={setInput}>
          <Label>JSON input</Label>
          <TextArea rows={8} spellCheck={false} autoCapitalize="off" autoCorrect="off" />
        </TextField>
        <div>
          <Switch className="dantic-switch" isSelected={strict} onChange={setStrict}>
            <span aria-hidden />Strict mode
          </Switch>
          <p className="dantic-hint">Strict mode rejects quoted numbers and booleans.</p>
        </div>
      </div>
      <div className="dantic-out">
        {response?.request !== request
          ? <h2 className="dantic-status" data-tone="run" aria-live="polite" aria-atomic="true"><LoaderCircle size={22} className="spin" aria-hidden />Validating</h2>
          : response.result ? <Outcome result={response.result} input={input} />
          : <>
              <h2 className="dantic-status" data-tone="err" aria-live="polite" aria-atomic="true"><CircleX size={22} aria-hidden />Could not validate</h2>
              <p className="dantic-hint">{response.inputError ?? 'The validator did not run. Check your connection and retry.'}</p>
              {!response.inputError && <Button className="btn sm dantic-retry" onPress={() => { setResponse(undefined); retry(n => n + 1) }}>Retry</Button>}
            </>}
      </div>
    </div>
    <div className="more">
      <Section title="Proved in Lean">
        <pre className="code">{proofs[model]}</pre>
        <p>Every value of the model carries a proof that its age is between 18 and 120. Lean checks the bound when the record is built, so validated data cannot break it.</p>
      </Section>
      <Section title="Lean model">
        <pre className="term">{models[model]}</pre>
      </Section>
    </div>
  </>
}
