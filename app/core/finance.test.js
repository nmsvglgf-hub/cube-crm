import test from 'node:test';
import assert from 'node:assert/strict';
import { clientFinance } from './finance.js';
const today = new Date(2026, 11, 3);
test('частичная оплата вычитается из прогноза; фактическая и ожидаемая выплаты попадают в свои месяцы', () => {
  const f = clientFinance([{ id: 'a', name: 'Тест', commission: 300000, commissionReceived: 100000, commissionReceivedDate: '2026-11-10', commissionExpectedDate: '2027-01-15' }], today);
  assert.equal(f.received, 100000); assert.equal(f.expected, 200000); assert.equal(f.pipeline, 200000);
  assert.equal(f.months.find((m) => m.key === '2027-01').expected, 200000);
  assert.equal(f.average, 100000); assert.equal(f.missing, 0);
});
test('пропуски и невозможные даты не превращаются в выплаты; переплата не даёт отрицательного прогноза', () => {
  const f = clientFinance([{ commission: 500, commissionExpectedDate: '2026-11-31' }, { commission: 100, commissionReceived: 200, commissionReceivedDate: '2026-12-01' }, {}], today);
  assert.equal(f.received, 200); assert.equal(f.expected, 0); assert.equal(f.pipeline, 500); assert.equal(f.missing, 2);
});
test('период проходит через год; выплаты за пределами периода не входят в итог', () => {
  const f = clientFinance([{ commissionReceived: 999, commissionReceivedDate: '2025-12-01' }], today);
  assert.deepEqual(f.months.map((m) => m.key), ['2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-03']);
  assert.equal(f.received, 0); assert.equal(f.average, 0);
  assert.equal(clientFinance([], today).pipeline, 0);
});

test('сохранённая карточка обновляет общий источник и денежные показатели без изменения других клиентов', async () => {
  const memory = new Map();
  const originalStorage = globalThis.localStorage;
  globalThis.localStorage = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) };
  try {
    const { clients, saveClient } = await import('./data.js');
    const snapshot = clients.map((c) => ({ ...c }));
    try {
      const first = clients[0];
      saveClient({ ...first, commission: 350000, commissionReceived: 50000, commissionReceivedDate: '2026-12-01', commissionExpectedDate: '2027-01-15' });
      assert.equal(clients.length, snapshot.length);
      assert.equal(clientFinance(clients, today).expected, 300000);
      const saved = JSON.parse(memory.get('cube-local-clients-v1'));
      assert.equal(saved.find((c) => c.id === first.id).commission, 350000);
      assert.deepEqual(saved.find((c) => c.id === snapshot[1].id), snapshot[1]);
    } finally { clients.splice(0, clients.length, ...snapshot); }
  } finally { globalThis.localStorage = originalStorage; }
});
