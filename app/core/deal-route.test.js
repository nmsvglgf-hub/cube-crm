import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTES, stepsOf, guessType, planDates, newRoute, routeStatus, markStep, markDoc, changeType } from './deal-route.js';

test('у каждого маршрута есть шаги с ответственным и документами', () => {
  for (const r of ROUTES) for (const s of stepsOf(r.id)) assert.ok(s.title && s.who && s.docs.length && Number.isInteger(s.days), `${r.id}:${s.id}`);
});

test('тип сделки угадывается по карточке', () => {
  assert.equal(guessType({ note: 'Вторичка · своя квартира в продаже' }), 'alt');
  assert.equal(guessType({ deal: { object: 'ЖК в Химках · 1-к' } }), 'new');
  assert.equal(guessType({ fee: '3 млн', deal: { object: 'Сокол · 2-к' } }), 'resale-mortgage');
  assert.equal(guessType({ deal: { object: 'Сокол · 2-к' } }), 'resale-cash');
});

test('плановые даты накапливаются от старта', () => {
  const d = planDates('rent', '2026-12-01');
  assert.deepEqual(d, { ownerCheck: '2026-12-02', lease: '2026-12-03', deposit: '2026-12-03', keys: '2026-12-03', fee: '2026-12-04' });
});

test('статус: текущий шаг, просрочка, документы; смена типа сохраняет общие отметки', () => {
  let r = newRoute('resale-cash', new Date('2026-12-01T12:00'));
  r = markStep(r, 'advance', true, new Date('2026-12-01T12:00'));
  r = markDoc(r, 'check:0', true);
  const s = routeStatus(r, new Date('2026-12-10T12:00'));
  assert.equal(s.done, 1);
  assert.equal(s.current.id, 'check');
  assert.deepEqual(s.overdue.map((x) => x.id).slice(0, 2), ['check', 'signing']);
  assert.equal(s.docsDone, 1);
  const m = changeType(r, 'resale-mortgage');
  assert.equal(m.done.advance, '2026-12-01');
  assert.equal(m.docs['check:0'], true);
  assert.ok(m.due.approval);
  assert.equal(routeStatus(markStep(m, 'advance', false), new Date('2026-12-01')).done, 0);
});
