// Рабочая база агента на сервере. Экраны по-прежнему читают хранилище браузера (как кэш),
// а каждое изменение уходит на сервер; при входе и возврате на вкладку база подтягивается с сервера.
import { api, apiMode, currentUser } from './session.js';
import { SYNC_KEYS, planPull } from './cloud-logic.js';

const OWNER = 'cube-cloud-owner', DIRTY = 'cube-cloud-dirty';
const on = () => apiMode() === 'server' && !!currentUser();
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* без хранилища */ } };
const dirty = () => { try { return JSON.parse(get(DIRTY) || '[]'); } catch { return []; } };
const setDirty = (list) => set(DIRTY, list.length ? JSON.stringify([...new Set(list)]) : null);

let timer = 0, flushing = null;
// Отправить изменённые разделы. Неотправленные остаются отмеченными и уйдут при следующей записи, входе или появлении сети.
export function flush() {
  clearTimeout(timer);
  if (!on()) return Promise.resolve();
  flushing ??= (async () => {
    for (const k of dirty()) {
      try { await api(`/api/data/${encodeURIComponent(k)}`, { method: 'PUT', body: { value: get(k) } }); setDirty(dirty().filter((x) => x !== k)); }
      catch { break; } // нет сети или сервер недоступен — попробуем позже
    }
  })().finally(() => { flushing = null; });
  return flushing;
}
// Вызывать после записи раздела в хранилище браузера
export function cloudSave(key) {
  if (!SYNC_KEYS.includes(key) || !on()) return;
  setDirty([...dirty(), key]);
  clearTimeout(timer);
  timer = setTimeout(flush, 400);
}

// Подтянуть базу с сервера. true — данные в браузере изменились (экраны нужно перезапустить).
export async function cloudPull() {
  if (!on()) return false;
  await flush();
  const server = await api('/api/data');
  const local = Object.fromEntries(SYNC_KEYS.map((k) => [k, get(k)]));
  const plan = planPull({ server, local, owner: get(OWNER), userId: currentUser().id, dirty: dirty() });
  for (const [k, v] of Object.entries(plan.upload)) await api(`/api/data/${encodeURIComponent(k)}`, { method: 'PUT', body: { value: v } });
  for (const k of SYNC_KEYS) set(k, plan.local[k]);
  set(OWNER, currentUser().id);
  setDirty([]);
  return plan.changed;
}

// Выход: дослать правки и убрать базу из браузера — на общем устройстве она не останется.
// false — правки не ушли (нет сети): база остаётся, выходить нельзя, иначе они пропадут
export async function cloudForget() {
  await flush().catch(() => {});
  if (on() && dirty().length) return false;
  [...SYNC_KEYS, OWNER, DIRTY].forEach((k) => set(k, null));
  return true;
}

// Вернулись на вкладку (правили с телефона) — подтянуть; перезапуск только если агент ничего не вводит
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', async () => {
    const busy = document.querySelector('dialog[open]') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if (document.visibilityState !== 'visible' || !on() || busy) return; // агент вводит — не трогаем, подтянем в следующий раз
    if (await cloudPull().catch(() => false)) location.reload();
  });
  window.addEventListener('online', () => flush());
  window.addEventListener('pagehide', () => {
    if (!on()) return;
    for (const k of dirty()) fetch(`/api/data/${encodeURIComponent(k)}`, { method: 'PUT', credentials: 'same-origin', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ value: get(k) }) });
  });
}
