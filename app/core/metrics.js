// Показатели агента из фундаментальных данных: клиенты (data.js), задачи (tasks.js), лента событий (client-links.js).
// Чистые функции: всё, что видно цифрой на главной, веб-главной, в профиле и уведомлениях, считается здесь.
// Проверка — node --test (metrics.test.js).

import { iso } from './task-logic.js';

export const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');
export const isoDay = iso;
// Подпись даты «6 дек» и цвет срока по виду — общие для главной и веб-главной
export const dayMonth = (iso) => new Date(iso + 'T00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
export const DEADLINE_COLOR = { deal: 'var(--r)', back: 'var(--l2)', task: 'var(--y)' };
const at = (s) => new Date(String(s).length === 10 ? s + 'T00:00' : s);
const dayStart = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const daysBetween = (a, b) => Math.round((dayStart(b) - dayStart(a)) / DAY);

// Касание — действие с клиентом. Служебные записи ленты (смена этапа, слияние, связи) касанием не считаются.
export const SERVICE_EVENTS = new Set(['stage', 'merge', 'reopen', 'relation', 'won', 'postponed', 'nocontact', 'lost']);
export function touchList(events, tasks) {
  return [
    ...events.filter((e) => !SERVICE_EVENTS.has(e.type) && e.at).map((e) => ({ clientId: e.clientId, at: e.at })),
    ...tasks.filter((t) => t.done && t.clientId && (t.doneAt || t.date)).map((t) => ({ clientId: t.clientId, at: t.doneAt || t.date }))
  ];
}

// Сколько дней назад было последнее касание; null — истории нет
export function lastTouchDays(clientId, touches, today = new Date()) {
  let last = null;
  for (const t of touches) if (t.clientId === clientId && (!last || at(t.at) > last)) last = at(t.at);
  return last ? Math.max(0, daysBetween(last, today)) : null;
}

// Касаний за последние N дней
export const touchesSince = (touches, today = new Date(), days = 30) => {
  const from = dayStart(today); from.setDate(from.getDate() - days + 1);
  return touches.filter((t) => at(t.at) >= from).length;
};

// График касаний: неделя — по дням с понедельника, месяц — 4 последние недели (с понедельника)
export const TOUCH_GOAL_DAY = 4;
export function touchSeries(touches, today = new Date(), period = 'week') {
  const t0 = dayStart(today);
  const monday = new Date(t0); monday.setDate(t0.getDate() - ((t0.getDay() + 6) % 7));
  const count = (from, to) => touches.filter((t) => { const d = at(t.at); return d >= from && d < to; }).length;
  if (period === 'week') {
    const labels = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    const vals = labels.map((_, i) => { const a = new Date(monday); a.setDate(monday.getDate() + i); const b = new Date(a); b.setDate(a.getDate() + 1); return count(a, b); });
    const cur = (t0.getDay() + 6) % 7, done = vals.slice(0, cur + 1).reduce((s, v) => s + v, 0);
    return { labels, vals, cur, future: cur + 1, goal: TOUCH_GOAL_DAY, sum: `${done} из ${TOUCH_GOAL_DAY * (cur + 1)} · цель ${TOUCH_GOAL_DAY} в день` };
  }
  const starts = [3, 2, 1, 0].map((k) => { const a = new Date(monday); a.setDate(monday.getDate() - k * 7); return a; });
  const vals = starts.map((a) => { const b = new Date(a); b.setDate(a.getDate() + 7); return count(a, b); });
  const labels = starts.map((a) => a.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', ''));
  const goal = TOUCH_GOAL_DAY * 5;
  return { labels, vals, cur: 3, future: 99, goal, sum: `${vals.reduce((s, v) => s + v, 0)} за 4 недели · цель ${goal} в неделю` };
}

// Конверсия в сделку: из всех клиентов — доля закрытых сделкой или дошедших до последнего этапа
export function dealConversion(clients, lastStage) {
  if (!clients.length) return null;
  const won = clients.filter((c) => c.outcome?.kind === 'won' || (!c.outcome && c.stage >= lastStage)).length;
  return Math.round(won / clients.length * 100);
}

// Цикл сделки: в среднем дней от первой записи о клиенте до закрытия сделкой; null — закрытых ещё нет
export function avgCycle(clients, events) {
  const spans = [];
  for (const c of clients) {
    if (c.outcome?.kind !== 'won' || !c.outcome.at) continue;
    const own = events.filter((e) => e.clientId === c.id && e.at).map((e) => at(e.at));
    const start = own.length ? new Date(Math.min(...own)) : c.createdAt ? at(c.createdAt) : null;
    if (start) spans.push(Math.max(0, daysBetween(start, at(c.outcome.at))));
  }
  return spans.length ? Math.round(spans.reduce((s, d) => s + d, 0) / spans.length) : null;
}

// День агента по задачам: сколько на сегодня, сделано, просрочено, по времени и ближайшая
export function daySummary(tasks, now = new Date()) {
  const today = isoDay(now), hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const todays = tasks.filter((t) => t.date === today);
  const overdue = tasks.filter((t) => !t.done && t.date && (t.date < today || (t.date === today && t.time && t.time < hm))).length;
  const upcoming = todays.filter((t) => !t.done && t.time && t.time >= hm).sort((a, b) => a.time.localeCompare(b.time));
  const next = upcoming[0] || null;
  const inMin = next ? (+next.time.slice(0, 2) * 60 + +next.time.slice(3)) - (now.getHours() * 60 + now.getMinutes()) : null;
  return {
    total: todays.length, done: todays.filter((t) => t.done).length, overdue,
    timed: upcoming.length,
    silence: tasks.filter((t) => !t.done && t.silence && t.date <= today).length,
    next, inMin
  };
}
export const inText = (min) => min == null ? '' : min < 60 ? `через ${min} мин` : `через ${Math.floor(min / 60)} ч${min % 60 ? ` ${min % 60} мин` : ''}`;

// Сроки на 14 дней из карточек и задач: бронь/аванс, возврат отложенного, важные задачи
export function deadlines(clients, tasks, today = new Date(), days = 14) {
  const t0 = isoDay(today), end = new Date(dayStart(today)); end.setDate(end.getDate() + days);
  const inRange = (iso) => iso && iso >= t0 && at(iso) <= end;
  const out = [];
  for (const c of clients) {
    if (!c.outcome && inRange(c.deal?.untilDate)) out.push({ date: c.deal.untilDate, kind: 'deal', clientId: c.id, text: `Истекает бронь — ${c.name}` });
    if (c.outcome?.kind === 'postponed' && inRange(c.outcome.until)) out.push({ date: c.outcome.until, kind: 'back', clientId: c.id, text: `Вернуться к клиенту — ${c.name}` });
  }
  for (const t of tasks) if (!t.done && t.important && inRange(t.date)) out.push({ date: t.date, kind: 'task', clientId: t.clientId, text: t.title });
  return out.sort((a, b) => a.date.localeCompare(b.date)).map((d) => ({ ...d, day: daysBetween(today, at(d.date)) }));
}

// Уведомления из данных: просрочки, истекающие брони, пора вернуться к отложенным, долгая тишина.
// id стабильный на день — прочитанное не всплывает снова, новое событие получает новый id.
export function buildNotifications(clients, tasks, touchesAll, today = new Date()) {
  const t0 = isoDay(today), out = [];
  const name = (id) => clients.find((c) => c.id === id)?.name || '';
  const dm = (iso) => iso.split('-').reverse().slice(0, 2).join('.');
  const hm = `${pad(today.getHours())}:${pad(today.getMinutes())}`;
  const late = (t) => !t.done && t.date && (t.date < t0 || (t.date === t0 && t.time && t.time < hm));
  for (const t of tasks) if (late(t)) out.push({ id: `late:${t.id}:${t0}`, kind: 'task', title: 'Просрочена задача', text: `${t.title}${t.clientId ? ` · ${name(t.clientId)}` : ''}`, href: '#/day-plan', clientId: t.clientId, time: t.date === t0 ? t.time : dm(t.date) });
  for (const d of deadlines(clients, [], today, 3)) out.push({ id: `${d.kind}:${d.clientId}:${d.date}`, kind: d.kind, title: d.kind === 'deal' ? (d.day ? `Бронь истекает через ${d.day} дн.` : 'Бронь истекает сегодня') : 'Пора вернуться к клиенту', text: d.text, href: `#/client?id=${d.clientId}`, clientId: d.clientId, time: dm(d.date) });
  for (const c of clients) {
    if (c.outcome?.kind === 'postponed' && c.outcome.until && c.outcome.until < t0) out.push({ id: `back:${c.id}:${c.outcome.until}`, kind: 'back', title: 'Пора вернуться к клиенту', text: `Было отложено до ${dm(c.outcome.until)} — ${c.name}`, href: `#/client?id=${c.id}`, clientId: c.id, time: dm(c.outcome.until) });
    if (c.outcome) continue;
    const quiet = lastTouchDays(c.id, touchesAll, today) ?? c.lastTouchDays;
    if (quiet >= 14) out.push({ id: `quiet:${c.id}:${t0}`, kind: 'quiet', title: `${quiet} дн. без касания`, text: c.name, href: `#/client?id=${c.id}`, clientId: c.id, time: '' });
  }
  return out;
}
