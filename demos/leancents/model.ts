import { allocate, jpy, split, total, usd, type CurrencyType } from 'leancents'

export type Order = {
  currency: CurrencyType
  amount: string
  method: 'equal' | 'weighted'
  people: number
  weights: string
}

export const initial: Order = {
  currency: 'USD', amount: '100.00', method: 'equal', people: 3, weights: '1, 1, 1',
}

// Parse the minor units as digits. Going through a JS number can change cents.
function parseAmount(currency: CurrencyType, raw: string) {
  const match = /^(-?)(\d{1,30})(?:\.(\d{0,2}))?$/.exec(raw.trim())
  if (!match) return null
  const [, sign = '', units = '', fraction = ''] = match
  if (currency === 'JPY') return fraction ? null : jpy(BigInt(sign + units))
  return usd(BigInt(sign + units + fraction.padEnd(2, '0')))
}

export function calculate(order: Order) {
  const { currency, method, people } = order
  const money = parseAmount(currency, order.amount)
  if (!money) return { error: currency === 'USD'
    ? 'Use up to 30 digits and at most two decimal places.'
    : 'Enter a whole number of yen with up to 30 digits.', field: 'amount' } as const

  const raw = order.weights.split(',').map(part => part.trim())
  const weighted = method === 'weighted'
  if (weighted && (raw.length < 2 || raw.length > 8 || !raw.every(s => /^\d{1,9}$/.test(s)))) {
    return { error: 'Use two to eight whole numbers from 0 to 999999999, separated by commas.', field: 'weights' } as const
  }
  const weights = weighted ? raw.map(BigInt) : []
  const shares = weighted ? allocate(money, weights) : split(money, BigInt(people))
  if (!shares) return { error: 'At least one weight must be positive.', field: 'weights' } as const

  const sum = total(currency, shares)
  const fn = weighted ? 'allocate' : 'split'
  const unit = currency.toLowerCase()
  const args = weighted ? '[' + weights.map(w => w + 'n').join(', ') + ']' : people + 'n'
  const code = `import { ${fn}, format, ${unit} } from "leancents"

const shares = ${fn}(${unit}(${money.amount}n), ${args})
console.log(shares?.map(format))`
  return { shares, money, sum, code, weights }
}
