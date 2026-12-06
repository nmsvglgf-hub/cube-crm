// Связи клиента со всей системой: объекты (покупатель / продавец, реакция), другие клиенты, лента событий.
// shortcut: хранится в localStorage этого браузера; когда появятся таблицы в ядре — читать и писать через API.
import { clients, byId, saveClient, removeClient, STAGES } from './data.js';
import { listObjects } from './objects.js';
import { listTasks, reassignTasks } from './tasks.js';
import { health, matchObjects, mergeClients, relationLabel } from './client-logic.js';
import { OUTCOMES, outcomeLabel } from './funnel-logic.js';
import { touchList, lastTouchDays } from './metrics.js';
import { cloudSave } from './cloud.js';

const K = { links: 'cube-client-objects', rel: 'cube-client-relations', ev: 'cube-client-events', seeded: 'cube-client-events-seeded' };
const read = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); cloudSave(k); } catch { /* без хранилища — до перезагрузки */ } };
// Местное время, как у задач (doneAt): иначе лента сортируется вперемешку
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };

// Первые записи ленты для демо-клиента, чтобы карточка не была пустой
if (!localStorage.getItem(K.seeded)) {
  write(K.ev, [...read(K.ev),
    { id: 'e1', clientId: 'a', type: 'pdf', text: 'Отправлен PDF: 3 ЖК, семейная ипотека', at: '2026-11-28T12:00' },
    { id: 'e2', clientId: 'a', type: 'calc', text: 'Расчёт: рассрочка против ипотеки', at: '2026-11-27T12:00' },
    { id: 'e3', clientId: 'a', type: 'meet', text: 'Первая встреча, запрос записан голосом', at: '2026-11-25T12:00' }]);
  write(K.links, [...read(K.links), { clientId: 'i', objectId: 'o2', role: 'buyer', status: 'liked', at: '2026-12-01T12:00' }]);
  try { localStorage.setItem(K.seeded, '1'); cloudSave(K.seeded); } catch {}
}

// ── Лента событий ──
export function addEvent(clientId, type, text, ref = '') {
  if (!clientId) return;
  write(K.ev, [...read(K.ev), { id: 'e' + Date.now() + Math.random().toString(36).slice(2, 5), clientId, type, text, ref, at: stamp() }]);
}
// Лента = свои события + выполненные задачи (с итогом). Новые сверху.
export function timeline(clientId) {
  const own = read(K.ev).filter((e) => e.clientId === clientId);
  const done = listTasks().filter((t) => t.clientId === clientId && t.done).map((t) => ({ id: 't-' + t.id, type: 'task', text: `${t.title}${t.outcome ? ` — ${t.outcome}` : ''}`, at: t.doneAt || t.date }));
  return [...own, ...done].sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

// ── Клиент ↔ объект ──
export const linksForClient = (clientId) => read(K.links).filter((l) => l.clientId === clientId);
export const linksForObject = (objectId) => read(K.links).filter((l) => l.objectId === objectId);
export function setLink(clientId, objectId, patch) {
  const all = read(K.links);
  const i = all.findIndex((l) => l.clientId === clientId && l.objectId === objectId && (patch.role ? l.role === patch.role : true));
  const next = { clientId, objectId, role: 'buyer', status: 'match', ...(i >= 0 ? all[i] : {}), ...patch, at: stamp() };
  if (i >= 0) all[i] = next; else all.push(next);
  write(K.links, all);
  return next;
}
export function removeLink(clientId, objectId, role) {
  write(K.links, read(K.links).filter((l) => !(l.clientId === clientId && l.objectId === objectId && l.role === role)));
}
// Подходящие объекты, которых ещё нет в подборке клиента
export function suggestions(client) {
  const have = new Set(linksForClient(client.id).map((l) => l.objectId));
  return matchObjects(client, listObjects()).filter((m) => !have.has(m.object.id));
}

// ── Клиент ↔ клиент ──
export function relationsFor(clientId) {
  return read(K.rel).filter((r) => r.a === clientId || r.b === clientId).map((r) => {
    const other = r.a === clientId ? r.b : r.a;
    return { ...r, other, label: relationLabel(r.kind, r.b === clientId) };
  });
}
export function addRelation(a, b, kind) {
  if (!a || !b || a === b) return;
  const all = read(K.rel).filter((r) => !((r.a === a && r.b === b) || (r.a === b && r.b === a)));
  write(K.rel, [...all, { a, b, kind }]);
}
export const removeRelation = (a, b) => write(K.rel, read(K.rel).filter((r) => !((r.a === a && r.b === b) || (r.a === b && r.b === a))));

// ── Этап и исход: один путь для карточки, воронки и массовых действий ──
const today = () => stamp().slice(0, 10);
export function setStage(id, stage) {
  const c = byId(id);
  if (!c || c.stage === stage) return c;
  const saved = saveClient({ ...c, stage, stageAt: today() });
  addEvent(id, 'stage', `Этап: ${STAGES[stage]}`, String(stage));
  return saved;
}
// kind: 'won' — в «Закрытые»; выпавшие: 'postponed' (until — до какой даты), 'nocontact', 'lost' (срыв, reason)
export function closeClient(id, kind, { reason = '', note = '', until = '' } = {}) {
  const c = byId(id);
  if (!c) return null;
  const outcome = { kind, reason, note, until, at: today() };
  const saved = saveClient({ ...c, outcome });
  addEvent(id, kind, `${outcomeLabel(outcome)}${note ? ` — ${note}` : ''}`);
  return saved;
}
export function reopenClient(id) {
  const c = byId(id);
  if (!c?.outcome) return c;
  const { outcome, ...rest } = c;
  const saved = saveClient({ ...rest, stageAt: today() });
  addEvent(id, 'reopen', `Снова в работе, этап «${STAGES[c.stage]}»`);
  return saved;
}
export const setDeal = (id, deal) => { const c = byId(id); return c ? saveClient({ ...c, deal: { ...(c.deal || {}), ...deal } }) : null; };
export const allEvents = () => read(K.ev);
// Касания всех клиентов: лента (без служебных записей) + выполненные задачи с клиентом
export const allTouches = () => touchList(read(K.ev), listTasks());
// «Дней без касания» у каждой карточки — из истории; без истории остаётся поле карточки (демо-клиенты)
export function syncTouches(today = new Date()) {
  const t = allTouches();
  for (const c of clients) { const d = lastTouchDays(c.id, t, today); if (d != null) c.lastTouchDays = d; }
}
export const stageEvents = () => read(K.ev).filter((e) => e.type === 'stage');
// После перестройки воронки номера этапов в ленте переводятся на новые
export const remapStageEvents = (map) => write(K.ev, read(K.ev).map((e) => (e.type === 'stage' && e.ref !== '' && e.ref != null && map[+e.ref] != null ? { ...e, ref: String(map[+e.ref]) } : e)));

// ── Сводка для любого экрана: здоровье, следующий шаг ──
export function clientState(c) {
  const open = listTasks().filter((t) => t.clientId === c.id && !t.done).sort((x, y) => `${x.date} ${x.time || '99'}`.localeCompare(`${y.date} ${y.time || '99'}`));
  const liked = linksForClient(c.id).filter((l) => l.status === 'liked').length;
  const closed = c.outcome && { level: 'closed', label: outcomeLabel(c.outcome), color: OUTCOMES[c.outcome.kind]?.color || 'var(--mu)', why: c.outcome.note ? [c.outcome.note] : [] };
  return { next: open[0] || null, openTasks: open.length, health: closed || health(c, { openTasks: open.length, liked }) };
}

// ── Слияние дублей: всё, что ссылалось на вторую карточку, переходит на основную ──
export function mergeInto(keepId, dropId) {
  const keep = byId(keepId), drop = byId(dropId);
  if (!keep || !drop) return null;
  const merged = saveClient(mergeClients(keep, drop));
  reassignTasks(dropId, keepId);
  write(K.links, read(K.links).map((l) => (l.clientId === dropId ? { ...l, clientId: keepId } : l)));
  write(K.ev, read(K.ev).map((e) => (e.clientId === dropId ? { ...e, clientId: keepId } : e)));
  write(K.rel, read(K.rel).map((r) => ({ ...r, a: r.a === dropId ? keepId : r.a, b: r.b === dropId ? keepId : r.b })).filter((r) => r.a !== r.b));
  removeClient(dropId);
  addEvent(keepId, 'merge', `Объединена с карточкой «${drop.name}»`);
  return merged;
}

