import test from 'node:test';
import assert from 'node:assert/strict';
import { nextRepeat, shiftTask, pickNow, autoTasks, parseQuick } from './task-logic.js';

const now = new Date(2026, 11, 7, 11, 20); // понедельник, 7 декабря 2026, 11:20
const clients = [
  { id: 'o', name: 'Олег Ли', stage: 3, lastTouchDays: 2 },
  { id: 'e', name: 'Елена Ш.', stage: 0, lastTouchDays: 0 },
  { id: 'm', name: 'Мария Соколова', stage: 1, lastTouchDays: 15 },
  { id: 'v', name: 'Виктория Лебедева', stage: 4, lastTouchDays: 2 }
];

test('повтор: день, неделя, месяц с концом месяца', () => {
  assert.equal(nextRepeat('2026-12-31', 'day'), '2027-01-01');
  assert.equal(nextRepeat('2026-12-07', 'week'), '2026-12-14');
  assert.equal(nextRepeat('2027-01-31', 'month'), '2027-02-28');
  assert.equal(nextRepeat('2026-12-07', ''), null);
});

test('перенос: через час с округлением, вечером, завтра со своим временем, понедельник через неделю', () => {
  assert.deepEqual(shiftTask({}, 'hour', now), { date: '2026-12-07', time: '12:30' });
  assert.deepEqual(shiftTask({}, 'evening', now), { date: '2026-12-07', time: '19:00' });
  assert.deepEqual(shiftTask({ time: '16:00' }, 'tomorrow', now), { date: '2026-12-08', time: '16:00' });
  assert.deepEqual(shiftTask({}, 'monday', now), { date: '2026-12-14', time: '10:00' });
  assert.deepEqual(shiftTask({}, 'evening', new Date(2026, 11, 7, 20, 0)), { date: '2026-12-08', time: '19:00' });
});

test('«Сейчас»: просроченная важнее будущей, звонок новому лиду выше обычной задачи', () => {
  const byId = (id) => clients.find((c) => c.id === id);
  const top = pickNow([
    { id: '1', title: 'Позже', date: '2026-12-07', time: '18:00' },
    { id: '2', title: 'Вчера', date: '2026-12-06', time: '' },
    { id: '3', title: 'Будущее', date: '2026-12-09' }
  ], byId, now);
  assert.equal(top.task.id, '2');
  assert.ok(top.why.includes('просрочена'));
  const lead = pickNow([{ id: 'a', date: '2026-12-07', time: '15:00' }, { id: 'b', date: '2026-12-07', time: '15:00', clientId: 'e', kind: 'call' }], byId, now);
  assert.equal(lead.task.id, 'b');
  assert.equal(pickNow([{ id: 'x', date: '2026-12-07', done: true }], byId, now), null);
});

test('автозадачи: лид, тишина, закрепление, после показа — и без повторов', () => {
  const tasks = [{ id: 's1', kind: 'show', clientId: 'o', done: true, doneAt: '2026-12-06T15:00:00' }];
  const rules = { lead: true, silence: true, afterShow: true, pin: true };
  const out = autoTasks(clients, tasks, rules, now);
  const by = Object.fromEntries(out.map((t) => [t.clientId, t]));
  assert.equal(by.e.kind, 'call'); assert.equal(by.e.time, '11:35'); assert.ok(by.e.important);
  assert.ok(by.m.silence);
  assert.match(by.v.auto, /^pin:v:2026-12$/);
  assert.equal(by.o.date, '2026-12-07'); assert.equal(by.o.auto, 'after:s1');
  assert.equal(autoTasks(clients, tasks.concat(out), rules, now).length, 0);
  assert.equal(autoTasks(clients, tasks, {}, now).length, 0);
});

test('быстрая фраза: дата, время, тип, клиент, адрес', () => {
  const t = parseQuick('Завтра в 12 показ с Олегом на Ленина 5', clients, now);
  assert.deepEqual([t.date, t.time, t.kind, t.clientId, t.address], ['2026-12-08', '12:00', 'show', 'o', 'Ленина 5']);
  assert.equal(t.title, 'Показ с Олегом');
  const c = parseQuick('позвонить Марии в пятницу в 9:30', clients, now);
  assert.deepEqual([c.date, c.time, c.kind, c.clientId], ['2026-12-11', '09:30', 'call', 'm']);
  const d = parseQuick('договор вечером', clients, now);
  assert.deepEqual([d.date, d.time, d.kind, d.clientId], ['2026-12-07', '19:00', 'docs', '']);
  assert.equal(parseQuick('через 3 дня написать Елене', clients, now).date, '2026-12-10');
});

test('выпавшие: отложенный возвращается задачей в свой день, срыв и закрытые — без автозадач', () => {
  const now = new Date('2026-12-06T10:00');
  const clients = [
    { id: 'p', name: 'Павел Орлов', stage: 1, outcome: { kind: 'postponed', until: '2026-12-06' } },
    { id: 'q', name: 'Ольга Н.', stage: 0, outcome: { kind: 'postponed', until: '2027-01-10' } },
    { id: 'l', name: 'Лев К.', stage: 0, lastTouchDays: 30, outcome: { kind: 'lost', reason: 'Дорого' } }
  ];
  const out = autoTasks(clients, [], { lead: true, silence: true, pin: true }, now);
  assert.deepEqual(out.map((t) => t.clientId), ['p']);
  assert.match(out[0].title, /Вернуться к клиенту — Павел О\./);
});
