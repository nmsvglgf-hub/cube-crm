import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMoney, parseRooms, matchScore, matchObjects, health, filterClients, findDuplicates, mergeClients, phonesOf, findByPhones } from './client-logic.js';

const anna = { id: 'a', name: 'Анна Ковалёва', phone: '+7 916 482-17-35', budget: 'до 14,5 млн', type: '2-к, 55–65 м²', loc: 'Новая Москва, МО юго-запад', pay: 'до 85 тыс.', stage: 2, lastTouchDays: 4 };
const o1 = { id: 'o1', status: 'active', data: { price: 14500000, rooms: '2', city: 'Москва', address: 'Новая Москва, Коммунарка', mortgage: true } };
const o2 = { id: 'o2', status: 'active', data: { price: 7900000, rooms: '1', city: 'Мытищи', address: 'ул. Мира, 12' } };
const o3 = { id: 'o3', status: 'active', data: { price: 18200000, rooms: '3', city: 'Москва', address: 'Химки' } };

test('деньги и комнаты из свободного текста', () => {
  assert.equal(parseMoney('до 14,5 млн'), 14500000);
  assert.equal(parseMoney('85 тыс.'), 85000);
  assert.equal(parseMoney(''), null);
  assert.equal(parseRooms('2-к, 55–65 м²'), '2');
  assert.equal(parseRooms('студия'), '0');
  assert.equal(parseRooms('дом'), null);
});

test('подбор: в бюджете + комнаты + район, дорогой объект отсекается', () => {
  const m = matchScore(anna, o1);
  assert.deepEqual(m.why, ['в бюджете', '2-к', 'нужный район', 'ипотека']);
  assert.equal(matchScore(anna, o3), null);
  assert.deepEqual(matchObjects(anna, [o2, o1, o3]).map((x) => x.object.id), ['o1']);
  assert.equal(matchScore(anna, { ...o1, status: 'archived' }), null);
});

test('здоровье: тишина без шага — теряем; есть шаг и этап показа — горячий', () => {
  assert.equal(health({ lastTouchDays: 15 }, { openTasks: 0 }).level, 'lost');
  assert.equal(health({ lastTouchDays: 10 }, { openTasks: 1 }).level, 'cooling');
  assert.equal(health({ lastTouchDays: 2, stage: 3 }, { openTasks: 1 }).level, 'hot');
  assert.equal(health({ lastTouchDays: 2, stage: 1 }, { openTasks: 1 }).level, 'ok');
});

test('сегменты и поиск по телефону', () => {
  const list = [anna, { id: 'm', name: 'Мария', budget: '21 млн', lastTouchDays: 15, phone: '+7 903 777-12-08' }];
  assert.deepEqual(filterClients(list, { segment: 'quiet' }).map((c) => c.id), ['m']);
  assert.deepEqual(filterClients(list, { segment: 'cheap' }).map((c) => c.id), ['a']);
  assert.deepEqual(filterClients(list, { query: '777' }).map((c) => c.id), ['m']);
});

test('дубли по телефону с разной записью и слияние без потери данных', () => {
  const dup = { id: 'x', name: 'Анна К.', phone: '8 (916) 482 17 35', fee: '3 млн', stage: 3, lastTouchDays: 1, note: 'Авито' };
  const [p] = findDuplicates([anna, dup]);
  assert.equal(p.reason, 'одинаковый телефон');
  const m = mergeClients({ ...anna, note: 'Telegram' }, dup);
  assert.equal(m.id, 'a'); assert.equal(m.name, 'Анна Ковалёва'); assert.equal(m.fee, '3 млн');
  assert.equal(m.stage, 3); assert.equal(m.lastTouchDays, 1); assert.equal(m.note, 'Telegram · Авито');
});

test('второй номер: поиск, дубли и поиск клиента по любому номеру', () => {
  const ivan = { id: 'v', name: 'Иван', phone: '+7 900 111-22-33', phones: ['+7 900 444-55-66'] };
  assert.deepEqual(phonesOf(ivan), ['+7 900 111-22-33', '+7 900 444-55-66']);
  assert.deepEqual(phonesOf({ phone: '' }), []);
  assert.equal(findByPhones([anna, ivan], ['8 (900) 444 55 66'])?.id, 'v');
  assert.equal(findByPhones([anna, ivan], ['+7 900 000-00-00']), null);
  assert.deepEqual(filterClients([anna, ivan], { query: '4445' }).map((c) => c.id), ['v']);
  assert.deepEqual(mergeClients(ivan, { id: 'x', phone: '+7 900 777-00-00', phones: ['8 900 111 22 33'] }).phones, ['+7 900 444-55-66', '+7 900 777-00-00']);
  assert.equal(findDuplicates([ivan, { id: 'x', name: 'Ваня', phone: '+7 900 444-55-66' }]).length, 1);
});
