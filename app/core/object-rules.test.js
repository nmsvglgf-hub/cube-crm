import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, validateStep, firstInvalidStep, summary } from './object-rules.js';

const step = (id) => STEPS.find((s) => s.id === id);
const full = {
  deal: 'sale', market: 'new', kind: 'flat', city: 'Москва', address: 'ул. Тестовская, 10', complex: 'ЖК Пример', deadline: 'IV кв. 2027',
  rooms: '2', area: 58, kitchen: 12, floor: 7, floors: 17, repair: 'white', price: 14500000,
  photos: ['a'], description: 'x'.repeat(100)
};

test('полностью заполненный объект готов к публикации', () => {
  for (const s of STEPS) assert.deepEqual(validateStep(s, full), {}, s.id);
  assert.equal(firstInvalidStep(full), STEPS.length - 1);
});

test('для новостройки ЖК и срок сдачи обязательны, для вторички — нет', () => {
  const nb = { ...full, complex: '', deadline: '' };
  assert.deepEqual(Object.keys(validateStep(step('address'), nb)).sort(), ['complex', 'deadline']);
  assert.deepEqual(validateStep(step('address'), { ...nb, market: 'resale' }), {});
});

test('проверки чисел и связей полей', () => {
  assert.equal(validateStep(step('params'), { ...full, floor: 20 }).floor, 'Этаж выше, чем этажей в доме');
  assert.equal(validateStep(step('params'), { ...full, kitchen: 60 }).kitchen, 'Кухня больше общей площади');
  assert.equal(validateStep(step('params'), { ...full, area: 2 }).area, 'Не меньше 5');
  assert.equal(validateStep(step('params'), { ...full, kind: 'house', floor: '', rooms: '' }).floor, undefined, 'у дома этаж не нужен');
});

test('фото и описание обязательны', () => {
  const e = validateStep(step('media'), { ...full, photos: [], description: 'коротко' });
  assert.equal(e.photos, 'Обязательное поле');
  assert.match(e.description, /Минимум 100/);
  assert.equal(firstInvalidStep({ ...full, photos: [] }), 4);
});

test('короткая строка параметров', () => {
  assert.equal(summary(full), '2-к, 58 м², 7/17 эт.');
  assert.equal(summary({ ...full, rooms: '0' }), 'Студия, 58 м², 7/17 эт.');
});
