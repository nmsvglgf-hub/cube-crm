import test from 'node:test';
import assert from 'node:assert/strict';
import { touchList, lastTouchDays, touchSeries, dealConversion, avgCycle, daySummary, inText, deadlines, buildNotifications } from './metrics.js';

const today = new Date('2026-12-06T10:00'); // воскресенье

test('касания: служебные записи не считаются, задача — по doneAt', () => {
  const t = touchList(
    [{ clientId: 'a', type: 'msg', at: '2026-12-01T10:00' }, { clientId: 'a', type: 'stage', at: '2026-12-05T10:00' }],
    [{ clientId: 'a', done: true, doneAt: '2026-12-03T09:00' }, { clientId: 'b', done: false, date: '2026-12-06' }]
  );
  assert.equal(t.length, 2);
  assert.equal(lastTouchDays('a', t, today), 3);
  assert.equal(lastTouchDays('b', t, today), null);
});

test('график касаний: неделя с понедельника, месяц — 4 недели', () => {
  const t = [{ at: '2026-11-30T10:00' }, { at: '2026-12-01T10:00' }, { at: '2026-12-01T12:00' }, { at: '2026-11-20T10:00' }];
  const w = touchSeries(t, today, 'week');
  assert.deepEqual(w.vals, [1, 2, 0, 0, 0, 0, 0]);
  assert.equal(w.cur, 6);
  const m = touchSeries(t, today, 'month');
  assert.deepEqual(m.vals, [0, 1, 0, 3]);
});

test('конверсия и цикл: нет данных — null', () => {
  assert.equal(dealConversion([], 4), null);
  const cl = [{ id: 'a', stage: 4 }, { id: 'b', stage: 1 }, { id: 'c', stage: 2, outcome: { kind: 'won', at: '2026-12-01T10:00' } }, { id: 'd', stage: 1, outcome: { kind: 'lost' } }];
  assert.equal(dealConversion(cl, 4), 50);
  assert.equal(avgCycle(cl.slice(0, 2), []), null);
  assert.equal(avgCycle(cl, [{ clientId: 'c', at: '2026-11-21T09:00' }]), 10);
});

test('день: просрочки, сделано, ближайшая задача', () => {
  const s = daySummary([
    { date: '2026-12-05', done: false },
    { date: '2026-12-06', time: '09:00', done: false },
    { date: '2026-12-06', time: '11:30', done: false, title: 'Показ' },
    { date: '2026-12-06', done: true },
    { date: '2026-12-06', done: false, silence: true }
  ], today);
  assert.deepEqual([s.total, s.done, s.overdue, s.timed, s.silence], [4, 1, 2, 1, 1]);
  assert.equal(s.next.title, 'Показ');
  assert.equal(inText(s.inMin), 'через 1 ч 30 мин');
});

test('сроки и уведомления из карточек и задач', () => {
  const cl = [
    { id: 'a', name: 'Анна', deal: { untilDate: '2026-12-08' } },
    { id: 'b', name: 'Борис', outcome: { kind: 'postponed', until: '2026-12-01' } },
    { id: 'c', name: 'Вера', lastTouchDays: 20 }
  ];
  const tasks = [{ id: 't', title: 'Позвонить', date: '2026-12-04', done: false, clientId: 'a' }, { id: 'v', title: 'Утром', date: '2026-12-06', time: '09:00', done: false }, { id: 'u', title: 'Договор', date: '2026-12-10', important: true, done: false }];
  assert.deepEqual(deadlines(cl, tasks, today).map((d) => [d.kind, d.day]), [['deal', 2], ['task', 4]]);
  const n = buildNotifications(cl, tasks, [{ clientId: 'a', at: '2026-12-05' }], today);
  assert.deepEqual(n.map((x) => x.kind).sort(), ['back', 'deal', 'quiet', 'task', 'task']);
  assert.equal(new Set(n.map((x) => x.id)).size, n.length);
});
