import test from 'node:test';
import assert from 'node:assert/strict';
import { expectedFee, columnStats, daysInStage, isStuck, conversion, untilInfo, lossReport } from './funnel-logic.js';

const today = new Date('2026-12-06T10:00');

test('комиссия: заполненная или оценка 2% от цены', () => {
  assert.deepEqual(expectedFee({ commission: 300000, budget: '12 млн' }), { value: 300000, estimated: false });
  assert.deepEqual(expectedFee({ budget: 'до 14,5 млн' }), { value: 290000, estimated: true });
  assert.equal(expectedFee({ budget: '', deal: { price: '9,8 млн' } }).value, 196000);
});

test('колонка: сумма, прогноз с вероятностью этапа, застрявшие', () => {
  const list = [{ stage: 3, budget: '10 млн', stageAt: '2026-11-01' }, { stage: 3, budget: '5 млн', commission: 150000, stageAt: '2026-12-05' }];
  assert.deepEqual(columnStats(list, 3, today), { count: 2, value: 15e6, forecast: Math.round((200000 + 150000) * 0.6), stuck: 1 });
});

test('дни на этапе: по дате перехода, иначе по дням без касания', () => {
  assert.equal(daysInStage({ stageAt: '2026-11-26' }, today), 10);
  assert.equal(daysInStage({ lastTouchDays: 4 }, today), 4);
  assert.equal(daysInStage({}, today), null);
  assert.equal(isStuck({ stage: 0, stageAt: '2026-12-01' }, today), true);
  assert.equal(isStuck({ stage: 3, stageAt: '2026-12-01' }, today), false);
});

test('конверсия и средний срок этапа по ленте', () => {
  const clients = [{ id: 'a', stage: 2 }, { id: 'b', stage: 0 }, { id: 'c', stage: 0 }, { id: 'd', stage: 4 }];
  const events = [
    { clientId: 'a', type: 'stage', ref: '0', at: '2026-11-01T10:00' },
    { clientId: 'a', type: 'stage', ref: '1', at: '2026-11-05T10:00' },
    { clientId: 'a', type: 'stage', ref: '2', at: '2026-11-11T10:00' },
    { clientId: 'c', type: 'stage', ref: '1', at: '2026-11-02T10:00' }, // дошла до подбора и вернулась в лиды
    { clientId: 'c', type: 'stage', ref: '0', at: '2026-11-03T10:00' },
    { clientId: 'b', type: 'note', ref: '3', at: '2026-11-03T10:00' }
  ];
  const r = conversion(clients, events);
  assert.deepEqual(r.map((x) => x.reached), [4, 3, 2, 1, 1]);
  assert.equal(r[0].next, 75);
  assert.equal(r[4].next, null);
  assert.equal(r[0].avgDays, 4);
  assert.equal(r[1].avgDays, Math.round((6 + 1) / 2));
});

test('срок брони и отчёт по отказам', () => {
  assert.deepEqual(untilInfo('2026-12-09', today), { until: '9 дек', daysLeft: 3 });
  assert.equal(untilInfo('', today), null);
  const rep = lossReport([{ stage: 3, outcome: { kind: 'lost', reason: 'Дорого' } }, { stage: 1, outcome: { kind: 'lost', reason: 'Дорого' } }, { stage: 2, outcome: { kind: 'won' } }]);
  assert.deepEqual(rep, [{ reason: 'Дорого', count: 2, stages: { 3: 1, 1: 1 } }]);
});

test('своя воронка: проверка и перенос клиентов при удалении и перестановке этапов', async () => {
  const { normalizeFunnel, remapStages } = await import('./funnel-logic.js');
  assert.equal(normalizeFunnel([{ name: 'А' }, { name: 'Б' }]).error, 'Нужно не меньше 3 этапов');
  assert.equal(normalizeFunnel([{ name: 'А' }, { name: ' ' }, { name: 'В' }]).error, 'У каждого этапа должно быть название');
  assert.equal(normalizeFunnel([{ name: 'А' }, { name: 'а' }, { name: 'В' }]).error, 'Названия этапов не должны повторяться');
  assert.deepEqual(normalizeFunnel([{ id: 'x', name: ' Лид ', p: '150', stuck: 0 }, { name: 'Б', p: 5.4, stuck: 3 }, { name: 'В' }]).stages[0], { id: 'x', name: 'Лид', p: 100, stuck: 1 });
  // удалили «Расчёт» (c), переставили «Показ» (d) перед «Подбором» (b), добавили новый n
  assert.deepEqual(remapStages(['a', 'b', 'c', 'd', 'e'], ['a', 'd', 'b', 'n', 'e']), [0, 2, 2, 1, 4]);
  assert.deepEqual(remapStages(['a', 'b'], ['z', 'b']), [0, 1]);
});

test('исходы выпавших клиентов: подписи и «пора вернуться»', async () => {
  const { outcomeLabel, isDue } = await import('./funnel-logic.js');
  assert.equal(outcomeLabel({ kind: 'postponed', until: '2027-01-12' }), 'Отложено до 12 янв');
  assert.equal(outcomeLabel({ kind: 'lost', reason: 'Дорого' }), 'Срыв: Дорого');
  assert.equal(outcomeLabel({ kind: 'nocontact' }), 'Не выходит на связь');
  assert.equal(isDue({ kind: 'postponed', until: '2026-12-06' }, '2026-12-06'), true);
  assert.equal(isDue({ kind: 'postponed', until: '2026-12-07' }, '2026-12-06'), false);
});
