import { useState } from 'react'
import { Button } from 'react-aria-components'
import { RotateCcw } from 'lucide-react'
import { PageHead, Section } from './Page'
import { foreign } from './foreign'
import { LeanactView } from './runtime/render.ts'
import { createTodoStore } from './store'
import './demo.css'

const theorems = [
  {
    claim: 'Add is disabled exactly while a request is pending.',
    code: `theorem view_submit_disabled_iff_pending
    (m : Model) :
    (view m).toWire.anyElem
      (isSubmitButton true) = true ↔
    m.domain.draft.pending.isSome = true`,
  },
  {
    claim: 'Submitting again while pending sends nothing, even from an outdated render.',
    code: `theorem dispatch_submit_while_pending_noop
    (rendered latest : Model) (handler : Nat)
    (emitted : (view rendered).toWire.anyElem
      (isSubmitForm handler) = true)
    (pending :
      latest.domain.draft.pending.isSome = true) :
    program.dispatch rendered latest handler .unit =
      (latest, [])`,
  },
  {
    claim: 'Text typed after a submit survives its success.',
    code: `theorem keep_edited_draft (m : Model)
    (typed title : String)
    (idle : m.domain.draft.pending = none) :
    let submitted :=
      (update m (.domain .submitDraft)).1
    let edited := (update submitted
      (.domain (.editDraft typed))).1
    let answered := (update edited
      (.domain (.addSucceeded
        m.domain.draft.nextId title))).1
    answered.domain.draft.text = typed ∧
      answered.domain.draft.pending = none`,
  },
  {
    claim: 'A reply to an older search changes nothing.',
    code: `theorem stale_search_ignored (m : Model)
    (ticket : Ticket) (ids : List Nat)
    (stale : ticket ≠ m.domain.search.current) :
    update m (.domain (.searchResolved ticket ids)) =
      (m, [])`,
  },
  {
    claim: 'Switching the filter leaves the tasks, the draft and the search alone.',
    code: `theorem local_filter_isolated
    (m : Model) (filter : Filter) :
    (update m (.localOp
      (.setFilter filter))).1.domain = m.domain ∧
    (update m (.localOp
      (.setFilter filter))).2 = []`,
  },
]

export default function Demo() {
  const [store, setStore] = useState(createTodoStore)
  return <>
    <PageHead>
      <Button className="btn sm" onPress={() => setStore(createTodoStore())}><RotateCcw size={16} aria-hidden />Reset</Button>
    </PageHead>
    <LeanactView store={store} foreign={foreign} />
    <div className="prose">
      <h2>Try to break it</h2>
      <p>Each add takes about a second. Press Enter twice, or start typing the next task before the first one lands. Short searches answer later than long ones, so type a word quickly and the late replies are dropped.</p>
    </div>
    <div className="todo-proofs">
      <Section title="Proved in Lean">
        <ul>
          {theorems.map(({ claim, code }) => <li key={claim}>
            <p>{claim}</p>
            <pre className="code">{code}</pre>
          </li>)}
        </ul>
      </Section>
    </div>
  </>
}
