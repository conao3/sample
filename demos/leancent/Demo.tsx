import { useState } from 'react'
import { Button, Input, Label, Radio, RadioGroup, TextField } from 'react-aria-components'
import { Check, Minus, Plus, RotateCcw } from 'lucide-react'
import { format } from 'leancent'
import { PageHead, Section } from './Page'
import { calculate, initial, type Order } from './model'
import './demo.css'

const theorems = {
  equal: `theorem total_split (m : Money c) (k : Nat)
    (h : 0 < k) : total (m.split k h) = m`,
  weighted: `theorem total_allocate (m : Money c) (ws : List Nat)
    (h : 0 < ws.sum) : total (m.allocate ws h) = m`,
}

const presets: { label: string, order: Partial<Order> }[] = [
  { label: '2¢ for 4', order: { amount: '0.02', people: 4, weights: '1, 1, 1, 1' } },
  { label: '2¢ by 2, 1, 1', order: { amount: '0.02', method: 'weighted', weights: '2, 1, 1' } },
  { label: '5¢ by 0, 1, 1', order: { amount: '0.05', method: 'weighted', weights: '0, 1, 1' } },
  { label: '¥1,000 by weight', order: { amount: '1000', currency: 'JPY', method: 'weighted', weights: '3, 2, 1' } },
  { label: '-10¢ by 1, 1, 1', order: { amount: '-0.10', method: 'weighted', weights: '1, 1, 1' } },
]

export default function Demo() {
  const [order, setOrder] = useState<Order>(initial)
  const edit = (changes: Partial<Order>) => setOrder(old => ({ ...old, ...changes }))
  const { currency, method, people, weights } = order
  const result = calculate(order)
  const equal = method === 'equal'
  const unit = currency === 'USD' ? 'cent' : 'yen'
  const balanced = !!result.sum && result.sum.amount === result.money.amount

  function changePeople(next: number) {
    edit({ people: next, weights: Array(next).fill(1).join(', ') })
  }

  // Note which shares absorb the remainder unit.
  function remainderNote(index: number) {
    if (!result.sum) return null
    const { amount } = result.money
    const share = result.shares[index]!.amount
    const base = equal
      ? result.shares.at(-1)!.amount
      : amount * result.weights[index]! / result.weights.reduce((a, b) => a + b, 0n)
    if (share === base) return null
    return share > base ? 'gets the extra ' + unit : 'gets 1 ' + unit + ' less'
  }

  return <>
    <PageHead>
      <Button className="btn sm" onPress={() => setOrder(initial)}><RotateCcw size={16} aria-hidden />Reset</Button>
    </PageHead>
    <div className="cents-io">
      <div className="cents-in">
        <RadioGroup className="seg" aria-label="Currency" orientation="horizontal"
          value={currency} onChange={value => edit({
            currency: value === 'JPY' ? 'JPY' : 'USD',
            amount: value === 'JPY' ? order.amount.replace(/\.0{0,2}$/, '') : order.amount,
          })}>
          <Radio value="USD">USD</Radio>
          <Radio value="JPY">JPY</Radio>
        </RadioGroup>
        <TextField className="field" value={order.amount}
          onChange={amount => edit({ amount })} isInvalid={result.field === 'amount'}>
          <Label>Amount in {currency === 'USD' ? 'dollars' : 'yen'}</Label>
          <Input className="input" inputMode={currency === 'USD' ? 'decimal' : 'numeric'} maxLength={34} />
        </TextField>
        <RadioGroup className="seg" aria-label="Method" orientation="horizontal"
          value={method} onChange={value => edit({ method: value === 'equal' ? 'equal' : 'weighted' })}>
          <Radio value="equal">Equal</Radio>
          <Radio value="weighted">Weighted</Radio>
        </RadioGroup>
        {equal ? (
          <div className="cents-step">
            <span className="label">People</span>
            <div>
              <Button className="btn" aria-label="Remove a person" isDisabled={people === 2} onPress={() => changePeople(people - 1)}>
                <Minus size={16} aria-hidden />
              </Button>
              <output aria-label="People">{people}</output>
              <Button className="btn" aria-label="Add a person" isDisabled={people === 8} onPress={() => changePeople(people + 1)}>
                <Plus size={16} aria-hidden />
              </Button>
            </div>
          </div>
        ) : (
          <TextField className="field" value={weights} isInvalid={result.field === 'weights'}
            onChange={weights => edit({ weights, people: Math.min(8, Math.max(2, weights.split(',').length)) })}>
            <Label>Weights, one per person</Label>
            <Input className="input" placeholder="3, 2, 1" maxLength={96} />
          </TextField>
        )}
        <div className="cents-try" role="group" aria-label="Examples">
          <span className="label">Try</span>
          {presets.map(preset => (
            <Button key={preset.label} className="btn sm" onPress={() => setOrder({ ...initial, ...preset.order })}>
              {preset.label}
            </Button>
          ))}
        </div>
      </div>
      <div className="cents-out">
        <div className="cents-out-head">
          <h2>Shares</h2>
          {balanced && <span className="state ok" aria-live="polite" aria-atomic="true"><Check size={16} aria-hidden />Exact sum</span>}
        </div>
        {result.error ? <p className="cents-error" aria-live="polite" aria-atomic="true">{result.error}</p> : result.sum && <>
          <table className="receipt">
            <tbody>
              {result.shares.map((share, index) => <tr key={index}>
                <th scope="row">Person {index + 1}{!equal && <span> · weight {String(result.weights[index])}</span>}</th>
                <td className="amount">{format(share)}</td>
                <td className="aside">{remainderNote(index)}</td>
              </tr>)}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Allocated total</th>
                <td className="amount">{format(result.sum)}</td>
                <td className="aside">{balanced && 'equals the amount you entered'}</td>
              </tr>
            </tfoot>
          </table>
          <p className="cents-note">{equal
            ? `The first shares absorb the remainder in order. Each share differs from the others by at most one ${unit}.`
            : `Each share is less than one ${unit} away from its exact proportion of the weights.`}</p>
        </>}
      </div>
    </div>
    <div className="more">
      <Section title="Proved in Lean">
        <pre className="code">{theorems[method]}</pre>
        <p>Holds for every amount, zero and negative included, and every {equal ? 'k > 0' : 'list of weights with a positive sum'}.</p>
      </Section>
      {result.code && <Section title="The same call in TypeScript">
        <pre className="term">{result.code}</pre>
      </Section>}
    </div>
    <div className="prose">
      <h2>The $100 problem</h2>
      <p>Split $100 three ways. Each share is $33.333..., and rounding every share to $33.33 pays out only $99.99: one cent disappears. leancent counts in cents and hands the remainder out one cent at a time from the first share.</p>
    </div>
  </>
}
