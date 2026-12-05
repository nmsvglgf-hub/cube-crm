import test from 'node:test';
import assert from 'node:assert/strict';
import { tasksToIcs } from './calendar.js';
const now = new Date(Date.UTC(2026, 11, 6, 9, 0, 0));

test('задача со временем и напоминанием: событие на 30 минут и сигнал за час', () => {
  const ics = tasksToIcs([{ id: 'u1', title: 'Показ ЖК, Олег; кв. 12', date: '2026-12-07', time: '12:30', remind: '60' }], now);
  assert.match(ics, /DTSTART:20261207T123000\r\nDTEND:20261207T130000/);
  assert.match(ics, /SUMMARY:Показ ЖК\\, Олег\\; кв\. 12/);
  assert.match(ics, /TRIGGER:-PT60M/);
  assert.match(ics, /UID:u1@cube-crm/);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
});

test('без времени — весь день до следующей даты; без даты и без напоминания — пропуск и без сигнала', () => {
  const ics = tasksToIcs([{ id: 'a', title: 'Договор', date: '2026-12-31', time: '', remind: '' }, { id: 'b', title: 'Без даты', time: '10:00' }], now);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/);
  assert.doesNotMatch(ics, /VALARM/);
  assert.doesNotMatch(ics, /Без даты/);
});

test('поздняя задача не уходит за полночь; длинные строки переносятся не длиннее 75 байт', () => {
  const ics = tasksToIcs([{ id: 'c', title: 'Позвонить '.repeat(20), date: '2026-12-07', time: '23:45' }], now);
  assert.match(ics, /DTEND:20261207T235900/);
  for (const line of ics.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75, line);
});
