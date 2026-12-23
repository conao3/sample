import test from 'node:test'
import assert from 'node:assert/strict'
import { dispatch, init, update, view } from './todo-api.ts'
import { sanitizeLeanString } from './runtime/sanitize.ts'

const domain = (model, msg) => update(model, { ctor: 'domain', msg })
const edit = (model, text) => domain(model, { ctor: 'editDraft', text })[0]
const submit = model => domain(model, { ctor: 'submitDraft' })
const titles = model => model.domain.items.map(item => item.title)

const elements = node => node.ctor === 'text' ? [] : [node, ...node.children.flatMap(elements)]
const find = (model, tag, test = () => true) =>
  elements(view(model)).filter(node => node.tag === tag && test(node))
const attr = (node, name) => node.attrs.find(a => a.name === name)?.value
const handler = (node, event) => node.attrs.find(a => a.ctor === 'on' && a.event === event).handler
const submitButton = model => {
  const buttons = find(model, 'button', node => attr(node, 'type') === 'submit')
  assert.equal(buttons.length, 1)
  return buttons[0]
}
const clickFilter = (model, name) => {
  const [tab] = find(model, 'button', node => node.children[0].value === name)
  return dispatch(model, model, handler(tab, 'click'), { ctor: 'unit' })
}
const rows = model => find(model, 'li').length

test('start with three tasks, an empty draft and no request', () => {
  const model = init()
  assert.deepEqual(model.domain.items.map(item => [item.id, item.completed]), [[1n, false], [2n, true], [3n, false]])
  assert.equal(model.domain.draft.text, '')
  assert.equal(model.domain.draft.pending, null)
  assert.equal(model.domain.matchingIds, null)
  assert.equal(model.display.filter, 'all')
  assert.equal(rows(model), 3)
})

test('a second submit changes nothing, even through a view rendered before the first', () => {
  const rendered = edit(init(), '  Water the plants ')
  const onSubmit = handler(find(rendered, 'form')[0], 'submit')
  const [pending, commands] = dispatch(rendered, rendered, onSubmit, { ctor: 'unit' })
  assert.deepEqual(commands, [{ ctor: 'postTodo', reqId: rendered.domain.draft.nextId, title: 'Water the plants' }])
  assert.deepEqual(submit(pending), [pending, []])
  assert.deepEqual(dispatch(rendered, pending, onSubmit, { ctor: 'unit' }), [pending, []])
})

test('the submit button is disabled exactly while a request is pending', () => {
  const idle = edit(init(), 'Call the bank')
  const [pending, [{ reqId, title }]] = submit(idle)
  const [added] = domain(pending, { ctor: 'addSucceeded', reqId, title })
  const [failed] = domain(pending, { ctor: 'addFailed', reqId })
  for (const model of [init(), idle, pending, added, failed]) {
    assert.equal(attr(submitButton(model), 'disabled'), model.domain.draft.pending !== null)
  }
  assert.equal(attr(submitButton(pending), 'disabled'), true)
  assert.equal(added.domain.draft.text, '')
  assert.equal(failed.domain.draft.text, 'Call the bank')
})

test('text typed while a request is pending survives its success', () => {
  const [pending, [{ reqId, title }]] = submit(edit(init(), 'First'))
  const [added] = domain(edit(pending, 'Second'), { ctor: 'addSucceeded', reqId, title })
  assert.equal(titles(added).at(-1), 'First')
  assert.equal(added.domain.draft.text, 'Second')
  assert.equal(added.domain.draft.pending, null)
  assert.deepEqual(domain(added, { ctor: 'addSucceeded', reqId, title }), [added, []])
})

test('a blank draft is not submitted', () => {
  const model = edit(init(), ' \u3000 ')
  assert.deepEqual(submit(model), [model, [{ ctor: 'focusInput' }]])
})

test('only the reply to the latest search is accepted', () => {
  const [first, [older]] = domain(init(), { ctor: 'setSearch', query: 'b' })
  const [second, [latest]] = domain(first, { ctor: 'setSearch', query: 'bread' })
  assert.equal(latest.query, 'bread')
  assert.deepEqual(domain(second, { ctor: 'searchResolved', ticket: older.ticket, ids: [1n, 3n] }), [second, []])
  const [found] = domain(second, { ctor: 'searchResolved', ticket: latest.ticket, ids: [3n] })
  assert.deepEqual(found.domain.matchingIds, [3n])
  assert.equal(rows(found), 1)
})

test('switching the filter keeps the tasks, the draft and the search', () => {
  const [searching] = domain(submit(edit(init(), 'Draft'))[0], { ctor: 'setSearch', query: 'o' })
  for (const [filter, count] of [['Active', 2], ['Completed', 1], ['All', 3]]) {
    const [model, commands] = clickFilter(searching, filter)
    assert.equal(model.display.filter, filter.toLowerCase())
    assert.deepEqual(model.domain, searching.domain)
    assert.deepEqual(commands, [])
    assert.equal(rows(model), count)
    const [direct, directCmds] = update(searching, {
      ctor: 'localOp',
      op: { ctor: 'setFilter', filter: filter.toLowerCase() },
    })
    assert.deepEqual(direct, model)
    assert.deepEqual(directCmds, [])
  }
})

test('replace lone surrogates before text reaches Lean', () => {
  assert.equal(sanitizeLeanString('牛乳 🥛'), '牛乳 🥛')
  assert.equal(sanitizeLeanString('a\ud83eb\udd5b'), 'a\ufffdb\ufffd')
  assert.equal(edit(init(), '牛乳 🥛').domain.draft.text, '牛乳 🥛')
})
