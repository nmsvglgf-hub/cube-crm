// Хранилище задач: одно на всё приложение (план дня, главная, окно задачи, календарь).
// shortcut: задачи живут в localStorage этого браузера; когда появится таблица tasks в ядре — читать/писать через API.
import { clients, tasks as planRows, saveClient } from './data.js';
import { getUi } from './store.js';
import { iso, hhmm, addDays, nextRepeat, isOverdue, autoTasks, shiftTask } from './task-logic.js';

const KEY = 'cube-tasks';
const SEEDED = 'cube-tasks-seeded';

function read() { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; } }
function write(all) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* без хранилища — до перезагрузки */ }
  sync(all);
}

// Демо-задачи из data.js один раз становятся настоящими, с датами.
function seed() {
  if (localStorage.getItem(SEEDED)) return;
  const today = iso(new Date());
  const demo = planRows.filter((t) => !t.silence).map((t) => ({
    id: t.id, title: t.title, clientId: t.clientId, important: !!t.important, done: false, remind: '60',
    kind: /показ/i.test(t.title) ? 'show' : /договор|pdf/i.test(t.title) ? 'docs' : /ответ|напис/i.test(t.title) ? 'msg' : 'call',
    date: t.overdue ? addDays(today, -1) : today, time: t.overdue ? '' : t.time,
    address: /показ/i.test(t.title) ? 'Мытищи, ЖК у станции' : ''
  }));
  const all = read();
  try { localStorage.setItem(KEY, JSON.stringify([...demo, ...all.filter((t) => !demo.some((d) => d.id === t.id))])); localStorage.setItem(SEEDED, '1'); } catch {}
}

const RULES_DEFAULT = { lead: true, silence: true, afterShow: true, pin: true };
export const rules = () => ({ ...RULES_DEFAULT, ...(getUi().taskRules || {}) });

// Строки для главной и старых экранов (формат core/data.js tasks): только открытые на сегодня и раньше.
function sync(all) {
  const now = new Date(), today = iso(now);
  const rows = all.filter((t) => !t.done && t.date && t.date <= today).map((t) => ({
    ...t, overdue: isOverdue(t, now) && t.date < today,
    time: t.date < today ? 'вчера' : t.time
  }));
  planRows.splice(0, planRows.length, ...rows);
}

export function listTasks() {
  const all = read();
  const fresh = autoTasks(clients, all, rules(), new Date());
  if (fresh.length) { write([...all, ...fresh]); return [...all, ...fresh]; }
  return all;
}

export function addTask(t) {
  const task = { done: false, remind: '60', ...t, id: t.id || 'u' + Date.now() + Math.random().toString(36).slice(2, 5) };
  write([...read(), task]);
  return task;
}

export function updateTask(id, patch) {
  const all = read();
  const i = all.findIndex((t) => t.id === id);
  if (i < 0) return null;
  all[i] = { ...all[i], ...patch };
  write(all);
  return all[i];
}

// Выполнено: касание клиента обнуляет «дни без касания»; повторяющаяся задача ставит следующую.
export function completeTask(id) {
  const now = new Date();
  const t = updateTask(id, { done: true, doneAt: `${iso(now)}T${hhmm(now)}` }); // местное время: по нему правило «после показа» берёт дату
  if (!t) return {};
  const c = clients.find((x) => x.id === t.clientId);
  if (c && c.lastTouchDays) { try { saveClient({ ...c, lastTouchDays: 0 }); } catch { /* карточка без изменений */ } }
  const date = t.repeat && nextRepeat(t.date || iso(new Date()), t.repeat);
  const next = date ? addTask({ ...t, id: undefined, done: false, doneAt: undefined, outcome: undefined, auto: undefined, date }) : null;
  return { task: t, next };
}

// Задачи второй карточки переходят основной (слияние дублей)
export const reassignTasks = (from, to) => write(read().map((t) => (t.clientId === from ? { ...t, clientId: to } : t)));

export const reopenTask = (id) => updateTask(id, { done: false, doneAt: undefined });
export const rescheduleTask = (id, preset) => { const t = read().find((x) => x.id === id); return t && updateTask(id, shiftTask(t, preset, new Date())); };

// Невыполненное — на указанную дату (время сохраняется): только просроченное или вместе с сегодняшним.
export function moveOpen(toDate, onlyOverdue = false) {
  const today = iso(new Date());
  write(read().map((t) => (!t.done && t.date && (onlyOverdue ? t.date < today : t.date <= today) ? { ...t, date: toDate } : t)));
}

seed();
sync(listTasks());
