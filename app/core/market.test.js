import test from 'node:test';
import assert from 'node:assert/strict';
import { median, groupStats, vsMarket } from './market.js';

const o = (id, city, rooms, area, price, extra = {}) => ({ id, status: 'active', data: { deal: 'sale', kind: 'flat', city, rooms, area, price, ...extra } });
const base = [
  o('a', 'Москва', '2', 50, 10_000_000), // 200 000 / м²
  o('b', 'Москва', '2', 50, 12_500_000), // 250 000
  o('c', 'Москва', '2', 50, 15_000_000), // 300 000
  o('d', 'Москва', '1', 40, 6_000_000),  // 150 000
  o('e', 'Мытищи', '1', 40, 8_000_000),
  o('x', 'Москва', '2', 50, 1, { deal: 'rent' }),
  { ...o('y', 'Москва', '2', 50, 99_000_000), status: 'draft' }
];

test('медиана чётного и нечётного ряда', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([]), 0);
});

test('группы по городу: только активные продажи, медиана и разброс', () => {
  const [msk, myt] = groupStats(base, (d) => d.city);
  assert.deepEqual(msk, { key: 'Москва', count: 4, median: 225000, min: 150000, max: 300000 });
  assert.equal(myt.count, 1);
  // Повтор id (правка демо-объекта): считается один раз, по первой записи
  const [again] = groupStats([o('e', 'Мытищи', '1', 40, 6_000_000), ...base], (d) => d.city).filter((g) => g.key === 'Мытищи');
  assert.deepEqual(again, { key: 'Мытищи', count: 1, median: 150000, min: 150000, max: 150000 });
});

test('объект против рынка: по комнатности, иначе по городу, иначе нет данных', () => {
  assert.deepEqual(vsMarket(o('n', 'Москва', '2', 50, 14_000_000), base), { median: 250000, diff: 12, count: 3, scope: 'rooms' });
  assert.equal(vsMarket(o('n', 'Москва', '3', 100, 20_000_000), base).scope, 'city');
  assert.equal(vsMarket(o('n', 'Мытищи', '1', 40, 8_000_000), base), null);
  assert.equal(vsMarket(o('n', 'Москва', '2', 0, 1), base), null);
});
