import test from 'node:test';
import assert from 'node:assert/strict';
import { mortgageSchedule } from './mortgage.js';

test('при нулевой ставке каждый платёж уменьшает долг и последний закрывает остаток', () => {
  const result = mortgageSchedule(2000000, 1000000, 0, 12);
  assert.equal(result.monthly, 83333.33);
  assert.equal(result.total, 1000000);
  assert.equal(result.interest, 0);
  assert.equal(result.rows.at(-1).balance, 0);
});

test('проценты рассчитываются от остатка, сумма графика сходится до копейки', () => {
  const result = mortgageSchedule(8000000, 2000000, 15, 240);
  assert.equal(result.rows.length, 240);
  assert.equal(result.rows[0].interest, 75000);
  assert.equal(result.rows.at(-1).balance, 0);
  const cents = (value) => Math.round(value * 100);
  assert.equal(cents(result.total), cents(result.loan) + cents(result.interest));
  assert.equal(cents(result.total), result.rows.reduce((sum, row) => sum + cents(row.payment), 0));
  assert.equal(mortgageSchedule(8000000, 8000000, 15, 240), null);
  assert.equal(mortgageSchedule(8000000, 1000000, 15, 361), null);
});
