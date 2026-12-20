import { useState } from 'react'
import { Button, Input, Label, Radio, RadioGroup, TextField } from 'react-aria-components'
import { CheckCircle2, Minus, Plus, RotateCcw } from 'lucide-react'
import { format } from 'leancents'
import { calculate, initial, type Order } from './model'
import './demo.css'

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
  const balanced = result.sum?.amount === result.money?.amount && !!result.sum

  function changePeople(next: number) {
    edit({ people: next, weights: Array(next).fill(1).join(', ') })
  }

  return (
    <div className="money-demo">
      <div className="money-grid">
        <div className="panel money-controls">
          <div className="money-heading">
            <span className="label">Split a payment</span>
            <Button className="money-reset" onPress={() => setOrder(initial)}>
              <RotateCcw size={14} /> Reset
            </Button>
          </div>
          <RadioGroup
            className="money-tabs" aria-label="Currency" orientation="horizontal"
            value={currency} onChange={value => edit({
              currency: value === 'JPY' ? 'JPY' : 'USD',
              amount: value === 'JPY' ? order.amount.replace(/\.0{0,2}$/, '') : order.amount,
            })}>
            <Radio value="USD">USD</Radio>
            <Radio value="JPY">JPY</Radio>
          </RadioGroup>
          <TextField className="money-field" value={order.amount}
            onChange={amount => edit({ amount })} isInvalid={result.field === 'amount'}>
            <Label>Amount in {currency === 'USD' ? 'dollars' : 'yen'}</Label>
            <Input inputMode={currency === 'USD' ? 'decimal' : 'numeric'} maxLength={34} />
          </TextField>
          <RadioGroup className="money-tabs" aria-label="Method" orientation="horizontal"
            value={method} onChange={value => edit({ method: value === 'equal' ? 'equal' : 'weighted' })}>
            <Radio value="equal">Equal</Radio>
            <Radio value="weighted">Weighted</Radio>
          </RadioGroup>
          {equal ? (
            <div className="money-people">
              <span>People</span>
              <div>
                <Button aria-label="Remove a person" isDisabled={people === 2} onPress={() => changePeople(people - 1)}>
                  <Minus size={16} />
                </Button>
                <output aria-label="People">{people}</output>
                <Button aria-label="Add a person" isDisabled={people === 8} onPress={() => changePeople(people + 1)}>
                  <Plus size={16} />
                </Button>
              </div>
            </div>
          ) : (
            <TextField className="money-field" value={weights} isInvalid={result.field === 'weights'}
              onChange={weights => edit({ weights, people: Math.min(8, Math.max(2, weights.split(',').length)) })}>
              <Label>Weights, one per person</Label>
              <Input placeholder="3, 2, 1" maxLength={96} />
            </TextField>
          )}
          <div className="money-examples" role="group" aria-label="Examples">
            {presets.map(preset => (
              <Button key={preset.label} className="btn" onPress={() => setOrder({ ...initial, ...preset.order })}>
                {preset.label}
              </Button>
            ))}
          </div>
        </div>
        <div className="panel money-results" aria-live="polite" aria-atomic="true">
          <div className="money-heading">
            <span className="label">Allocated total</span>
            {balanced && <span className="money-check"><CheckCircle2 size={15} /> Exact sum</span>}
          </div>
          {result.error ? <p className="money-error">{result.error}</p> : result.sum && (
            <>
              <strong className="money-sum">{format(result.sum)}</strong>
              <ol className="money-bars">
                {result.shares.map((share, index) => {
                  // Only bar lengths use floating point. Money stays in integer minor units.
                  const ratio = result.money.amount === 0n ? 0
                    : Math.max(0, Math.min(100, Number(share.amount * 10000n / result.money.amount) / 100))
                  return (
                    <li key={index}>
                      <div><span>Person {index + 1}{!equal && '  (' + result.weights[index] + ')'}</span>
                        <strong>{format(share)}</strong>
                      </div>
                      <div className="money-track"><span style={{ width: ratio + '%' }} /></div>
                    </li>
                  )
                })}
              </ol>
              <p className="money-note">{equal
                ? `Extra ${unit === 'cent' ? 'cents' : 'yen'} go to the first people in order. Each share differs from the others by at most one ${unit}.`
                : `The numbers in parentheses are weights. Each share is less than one ${unit} away from its exact proportion.`}</p>
            </>
          )}
        </div>
      </div>
      {result.code && <div className="money-example">
        <span className="label">TypeScript</span>
        <pre><code>{result.code}</code></pre>
      </div>}
    </div>
  )
}
