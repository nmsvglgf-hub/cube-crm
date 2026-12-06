import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES, contractValues } from './contract-templates.js';
import { fill, gaps } from './template-fill.js';

const client = { name: 'Виктория Лебедева', phone: '+7 916 205-90-14', budget: '15,2 млн', type: '2-к', loc: 'Сокол', deal: { kind: 'Аванс', price: '15,2 млн', sum: '200 тыс.', untilDate: '2026-12-12' } };
const object = { data: { kind: 'flat', rooms: '2', city: 'Москва', address: 'ул. Мира, 12', area: 54, floor: 5, floors: 9, price: 15_200_000 } };
const agent = { name: 'Никита', phone: '+7 900 000-00-00', agency: 'cube' };

test('у каждой рыбы уникальный id, текст с полями и сторона клиента', () => {
  assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, TEMPLATES.length);
  for (const t of TEMPLATES) {
    assert.ok(t.title && t.group && t.role, t.id);
    assert.ok(gaps(t.text).length > 3, `мало полей: ${t.id}`);
  }
});

test('договор аванса: клиент — покупатель, цена и аванс прописью, срок из сделки', () => {
  const t = TEMPLATES.find((x) => x.id === 'advance');
  const text = fill(t.text, contractValues({ client, object, agent, role: t.role, today: new Date('2026-12-06') })).replace(/[\u00a0\u202f]/g, " ");
  assert.match(text, /Виктория Лебедева, паспорт \[паспорт покупателя\]/);
  assert.match(text, /15 200 000 ₽ \(пятнадцать миллионов двести тысяч рублей 00 копеек\)/);
  assert.match(text, /200 000 ₽ \(двести тысяч рублей 00 копеек\)/);
  assert.match(text, /в срок до 12\.12\.2026/);
  assert.match(text, /2-комнатная квартира общей площадью 54 кв\. м/);
  assert.ok(gaps(text).includes('ФИО продавца'), 'данные второй стороны агент вписывает сам');
});

test('агентский договор: клиент — принципал, агент — из профиля', () => {
  const t = TEMPLATES.find((x) => x.id === 'agent-buyer');
  const text = fill(t.text, contractValues({ client, agent, role: t.role })).replace(/[\u00a0\u202f]/g, " ");
  assert.match(text, /^АГЕНТСКИЙ ДОГОВОР/);
  assert.match(text, /Виктория Лебедева, паспорт/);
  assert.match(text, /Принципал: ____________ \/Виктория Лебедева\//);
  assert.match(text, /Агент: ____________ \/Никита\//);
  assert.match(text, /бюджет — до 15 200 000 ₽/);
});
