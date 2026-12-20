import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calculate, initial } from './model.ts'

test('split and allocation place the last cents differently', () => {
  const input = { ...initial, amount: '0.02', people: 4, weights: '1, 1, 1, 1' }
  assert.deepEqual(calculate(input).shares.map(v => v.amount), [1n, 1n, 0n, 0n])
  assert.deepEqual(calculate({ ...input, method: 'weighted' }).shares.map(v => v.amount), [1n, 0n, 1n, 0n])
})

test('weighted allocation breaks ties in order, skips zero weights and handles negative amounts', () => {
  const usd = (amount, weights) => calculate({ ...initial, amount, method: 'weighted', weights }).shares.map(v => v.amount)
  assert.deepEqual(usd('0.02', '2, 1, 1'), [1n, 1n, 0n])
  assert.deepEqual(usd('0.05', '0, 1, 1'), [0n, 3n, 2n])
  assert.deepEqual(usd('-0.10', '1, 1, 1'), [-4n, -3n, -3n])
})

test('retain every minor unit, including negative amounts beyond JS safe integers', () => {
  const negative = calculate({ ...initial, amount: '-9007199254740993.01' })
  assert.equal(negative.sum.amount, -900719925474099301n)
  const yen = calculate({ ...initial, currency: 'JPY', amount: '1000', method: 'weighted', weights: '3,2,1' })
  assert.equal(yen.sum.amount, 1000n)
  assert.deepEqual(yen.shares.map(v => v.amount), [500n, 334n, 166n])
})

test('reject invalid amounts and weight lists', () => {
  for (const amount of ['1e2', '0.123', 'NaN', '', '1,000', '9'.repeat(31)]) {
    assert.equal(calculate({ ...initial, amount }).field, 'amount')
  }
  assert.equal(calculate({ ...initial, currency: 'JPY', amount: '99.1' }).field, 'amount')
  for (const weights of ['-1,2', '0,0', '', '1,', '1,2,3,4,5,6,7,8,9']) {
    assert.equal(calculate({ ...initial, method: 'weighted', weights }).field, 'weights')
  }
})
