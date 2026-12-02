// Запуск: node --test app/modules/calc/calc.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { annuity, scenarios } from './calc.js';

test('аннуитет совпадает с эталоном: 1 млн, 12% годовых, 12 мес.', () => {
  assert.ok(Math.abs(annuity(1e6, 12, 12) - 88848.79) < 0.01);
});

test('нулевая ставка — равные доли, нулевая сумма — ноль', () => {
  assert.equal(annuity(1200, 0, 12), 100);
  assert.equal(annuity(0, 10, 12), 0);
});

test('100% оплата дешевле цены на размер скидки', () => {
  const s = scenarios({ price: 10, down: 30, years: 20, rate: 20, discount: 5, markup: 7 });
  assert.equal(s.find((x) => x.id === 'cash').total, 9.5e6);
});

test('рассрочка не берёт взнос меньше 30%', () => {
  const s = scenarios({ price: 10, down: 10, years: 20, rate: 20, discount: 5, markup: 7 });
  assert.ok(Math.abs(s.find((x) => x.id === 'install').upfront - 10.3e6 * 0.3) < 1e-6);
});
