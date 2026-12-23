import { dispatch, init, update, view, type Todo_Cmd, type Todo_TodoItem } from './todo-api.ts'
import { createLeanactStore, type LeanactStore } from './runtime/store.ts'

type Model = ReturnType<typeof init>
type Msg = Parameters<typeof update>[1]

// Adds are slow enough to submit again or keep typing. Short searches answer
// last, so typing a word quickly leaves late replies to older queries.
const addDelay = 1200
const searchDelay = (query: string) => Math.max(150, 900 - query.length * 150)

function findMatches(items: readonly Todo_TodoItem[], query: string) {
  const needle = query.toLowerCase()
  return items.filter(item => item.title.toLowerCase().includes(needle)).map(item => item.id)
}

// Leave the focus alone when the visitor has moved on to another control.
function focusDraft() {
  const input = document.querySelector<HTMLInputElement>('#todo-draft')
  const active = document.activeElement
  if (!active || active === document.body || input?.form?.contains(active)) input?.focus()
}

/** Runs the commands emitted by the Lean program against a simulated server. */
export function createTodoStore(): LeanactStore<Model, Msg> {
  const store: LeanactStore<Model, Msg> = createLeanactStore<Model, Msg, Todo_Cmd>(
    { init, view, dispatch, update },
    {
      onCommand(cmd, send) {
        switch (cmd.ctor) {
          case 'postTodo': {
            const { reqId, title } = cmd
            setTimeout(
              () => send({ ctor: 'domain', msg: { ctor: 'addSucceeded', reqId, title } }),
              addDelay,
            )
            break
          }
          case 'runSearch': {
            const { ticket, query } = cmd
            const ids = findMatches(store.getState().domain.items, query)
            setTimeout(
              () => send({ ctor: 'domain', msg: { ctor: 'searchResolved', ticket, ids } }),
              searchDelay(query),
            )
            break
          }
          case 'focusInput':
            focusDraft()
        }
      },
      onError: console.error,
    },
  )
  return store
}
