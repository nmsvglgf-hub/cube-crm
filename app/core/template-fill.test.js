import test from 'node:test';
import assert from 'node:assert/strict';
import { fill, gaps } from './template-fill.js';

test('подставляет известное, пустое и неизвестное оставляет в скобках', () => {
  const t = 'Здравствуйте, [Имя]! [тип объекта] за [цена], [два преимущества]. Район: [район]';
  const out = fill(t, { 'имя': 'Анна', 'тип объекта': '2-к, 58 м²', 'цена': '14 500 000 ₽', 'район': '' });
  assert.equal(out, 'Здравствуйте, Анна! 2-к, 58 м² за 14 500 000 ₽, [два преимущества]. Район: [район]');
  assert.deepEqual(gaps(out), ['два преимущества', 'район']);
});

test('сумма прописью: рубли, тысячи женского рода, миллионы, копейки', async () => {
  const { amountWords } = await import('./template-fill.js');
  assert.equal(amountWords(14_500_000), 'четырнадцать миллионов пятьсот тысяч рублей 00 копеек');
  assert.equal(amountWords(2_021), 'две тысячи двадцать один рубль 00 копеек');
  assert.equal(amountWords(50_000.5), 'пятьдесят тысяч рублей 50 копеек');
  assert.equal(amountWords(112), 'сто двенадцать рублей 00 копеек');
  assert.equal(amountWords(1_001_003), 'один миллион одна тысяча три рубля 00 копеек');
  assert.equal(amountWords(0), 'ноль рублей 00 копеек');
});
