import test from 'node:test';
import assert from 'node:assert/strict';
import { planPull } from './cloud-logic.js';

const C = 'cube-local-clients-v1', T = 'cube-tasks';

test('первый вход с базой в браузере: всё уходит на сервер, браузер не меняется', () => {
  const r = planPull({ server: {}, local: { [C]: '[1]', [T]: '[2]' }, owner: null, userId: 'u' });
  assert.deepEqual(r.upload, { [C]: '[1]', [T]: '[2]' });
  assert.equal(r.changed, false);
});

test('новое устройство: база с сервера заменяет демо в браузере', () => {
  const r = planPull({ server: { [C]: '[9]' }, local: { [T]: '[demo]' }, owner: null, userId: 'u' });
  assert.deepEqual(r.upload, {});
  assert.equal(r.local[C], '[9]');
  assert.equal(r.local[T], null);
  assert.equal(r.changed, true);
});

test('другой агент в том же браузере: его база не утекает к новому', () => {
  const r = planPull({ server: {}, local: { [C]: '[чужие]' }, owner: 'a', userId: 'b' });
  assert.deepEqual(r.upload, {});
  assert.equal(r.local[C], null);
  assert.equal(r.changed, true);
});

test('своя база: сервер главный, неотправленная правка уходит на сервер', () => {
  const r = planPull({ server: { [C]: '[сервер]', [T]: '[старые]' }, local: { [C]: '[сервер]', [T]: '[новые]' }, owner: 'u', userId: 'u', dirty: [T] });
  assert.deepEqual(r.upload, { [T]: '[новые]' });
  assert.equal(r.changed, false);
  const same = planPull({ server: { [C]: '[2]' }, local: { [C]: '[1]' }, owner: 'u', userId: 'u' });
  assert.equal(same.local[C], '[2]');
  assert.equal(same.changed, true);
});
