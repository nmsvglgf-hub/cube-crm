// Логика задач без браузера: даты, перенос, повтор, приоритет, автозадачи, разбор быстрой фразы.
// Всё — чистые функции, проверяются node --test (task-logic.test.js).

import { FUNNEL } from './client-logic.js';

export const KINDS = [['call', 'Звонок'], ['meet', 'Встреча'], ['show', 'Показ'], ['docs', 'Документы'], ['msg', 'Написать'], ['other', 'Другое']];
export const REPEATS = [['', 'Не повторять'], ['day', 'Каждый день'], ['week', 'Каждую неделю'], ['month', 'Каждый месяц']];

const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const shortName = (name = '') => { const [a, b] = name.split(' '); return b ? `${a} ${b[0]}.` : a; };
const mins = (t) => (/^\d{2}:\d{2}$/.test(t || '') ? +t.slice(0, 2) * 60 + +t.slice(3) : null);

// Следующая дата повторяющейся задачи. Месяц: 31 января → 28 (29) февраля.
export function nextRepeat(date, repeat) {
  if (repeat === 'day') return addDays(date, 1);
  if (repeat === 'week') return addDays(date, 7);
  if (repeat === 'month') {
    const d = parse(date), day = d.getDate();
    const n = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const last = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate();
    n.setDate(Math.min(day, last));
    return iso(n);
  }
  return null;
}

// Перенос одним нажатием. Время задачи сохраняется, если у пресета нет своего.
export const SHIFTS = [['hour', 'Через час'], ['evening', 'Вечером'], ['tomorrow', 'Завтра'], ['monday', 'В понедельник']];
export function shiftTask(task, preset, now) {
  const today = iso(now);
  if (preset === 'hour') {
    const d = new Date(now.getTime() + 60 * 60000);
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
    return { date: iso(d), time: hhmm(d) };
  }
  if (preset === 'evening') return now.getHours() < 19 ? { date: today, time: '19:00' } : { date: addDays(today, 1), time: '19:00' };
  if (preset === 'tomorrow') return { date: addDays(today, 1), time: task.time || '10:00' };
  if (preset === 'monday') return { date: addDays(today, ((8 - now.getDay()) % 7) || 7), time: task.time || '10:00' };
  return { date: task.date, time: task.time };
}

export const isOverdue = (t, now) => !t.done && !!t.date && (t.date < iso(now) || (t.date === iso(now) && mins(t.time) != null && mins(t.time) < now.getHours() * 60 + now.getMinutes() - 60));

// «Что делать сейчас»: очки и причины, чтобы агент видел, почему задача первая.
export function scoreTask(t, client, now) {
  const why = [];
  let s = 0;
  if (t.date < iso(now)) { s += 50; why.push('просрочена'); }
  if (t.important) { s += 20; why.push('важная'); }
  const m = mins(t.time), cur = now.getHours() * 60 + now.getMinutes();
  if (t.date === iso(now) && m != null) {
    if (m - cur <= 60 && m - cur >= -60) { s += 30; why.push(m >= cur ? `через ${m - cur} мин` : 'время пришло'); }
    else if (m - cur > 0 && m - cur <= 180) s += 15;
  }
  if (client) {
    if (client.stage === 0 && (t.kind === 'call' || t.kind === 'msg')) { s += 25; why.push('новый лид — чем быстрее, тем выше шанс'); }
    if (client.stage >= FUNNEL.last - 1) { s += client.stage * 5; why.push(client.stage === FUNNEL.last ? 'клиент на закреплении' : 'близко к сделке'); }
    if ((client.lastTouchDays || 0) >= 14) { s += 10; why.push(`${client.lastTouchDays} дн. без касания`); }
  }
  return { score: s, why };
}
export function pickNow(tasks, clientById, now) {
  const today = iso(now);
  return tasks.filter((t) => !t.done && t.date && t.date <= today)
    .map((t) => ({ task: t, ...scoreTask(t, clientById(t.clientId), now) }))
    .sort((a, b) => b.score - a.score || (mins(a.task.time) ?? 1e4) - (mins(b.task.time) ?? 1e4))[0] || null;
}

// Автозадачи по правилам. Ключ auto не даёт создать одну и ту же задачу дважды.
export const RULES = [
  ['lead', 'Новый лид — позвонить в течение 15 минут'],
  ['silence', 'Тишина 14 дней — напомнить о клиенте'],
  ['afterShow', 'После показа — подборка на следующий день'],
  ['pin', 'Клиент на закреплении — касание раз в месяц']
];
export function autoTasks(clients, tasks, rules, now) {
  const today = iso(now), out = [];
  const keys = new Set(tasks.map((t) => t.auto).filter(Boolean));
  const busy = new Set(tasks.filter((t) => !t.done && t.clientId).map((t) => t.clientId));
  const add = (t) => { if (keys.has(t.auto)) return; keys.add(t.auto); busy.add(t.clientId); out.push({ id: 'a-' + t.auto, done: false, remind: '15', ...t }); };
  for (const c of clients) {
    const n = shortName(c.name);
    // Отложенный клиент возвращается задачей в день, до которого отложили; остальные выпавшие и закрытые — без автозадач
    if (c.outcome) {
      if (c.outcome.kind === 'postponed' && c.outcome.until && c.outcome.until <= today) add({ auto: `back:${c.id}:${c.outcome.until}`, title: `Вернуться к клиенту — ${n}, было отложено`, kind: 'call', clientId: c.id, date: today, time: '', important: true });
      continue;
    }
    if (rules.lead && c.stage === 0 && !busy.has(c.id)) {
      const d = new Date(now.getTime() + 15 * 60000);
      d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
      add({ auto: `lead:${c.id}`, title: `Первый звонок — ${n}`, kind: 'call', clientId: c.id, date: today, time: hhmm(d), important: true });
    }
    if (rules.silence && (c.lastTouchDays || 0) >= 14 && !busy.has(c.id)) add({ auto: `silence:${c.id}:${today}`, title: `Напомнить о себе — ${n}, ${c.lastTouchDays} дн. тишины`, kind: 'msg', clientId: c.id, date: today, time: '', silence: true });
    if (rules.pin && c.stage === FUNNEL.last && !busy.has(c.id)) add({ auto: `pin:${c.id}:${today.slice(0, 7)}`, title: `Касание на закреплении — ${n}`, kind: 'call', clientId: c.id, date: today, time: '' });
  }
  if (rules.afterShow) {
    for (const t of tasks) {
      if (t.kind !== 'show' || !t.done || !t.clientId || busy.has(t.clientId)) continue;
      const c = clients.find((x) => x.id === t.clientId);
      if (c?.outcome) continue;
      add({ auto: `after:${t.id}`, title: `Подборка после показа — ${shortName(c?.name)}`, kind: 'msg', clientId: t.clientId, date: addDays((t.doneAt || today).slice(0, 10), 1), time: '10:00' });
    }
  }
  return out;
}

// Быстрая фраза → задача: «Завтра в 12 показ с Олегом на Ленина 5».
const WEEK = [['воскресень', 0], ['понедельник', 1], ['вторник', 2], ['сред', 3], ['четверг', 4], ['пятниц', 5], ['суббот', 6]];
const KIND_WORDS = [[/показ/i, 'show'], [/позвон|звон|набрат/i, 'call'], [/встреч/i, 'meet'], [/договор|документ|дду|ипотечн.* заявк/i, 'docs'], [/напис|отправ|подборк|сообщ/i, 'msg']];
export function parseQuick(text, clients, now) {
  let s = ` ${text.trim()} `;
  const today = iso(now);
  let date = today, time = '', address = '';
  const cut = (re, fn) => { s = s.replace(re, (...m) => { fn(m); return ' '; }); };
  cut(/\s(сегодня)\s/i, () => { date = today; });
  cut(/\s(послезавтра)\s/i, () => { date = addDays(today, 2); });
  cut(/\s(завтра)\s/i, () => { date = addDays(today, 1); });
  cut(/\sчерез\s(\d+)\s(?:дн|день|дня|дней)\S*\s/i, (m) => { date = addDays(today, +m[1]); });
  cut(/\s(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?\s/, (m) => {
    const y = m[3] ? +m[3] : now.getFullYear();
    let d = `${y}-${pad(+m[2])}-${pad(+m[1])}`;
    if (!m[3] && d < today) d = `${y + 1}-${pad(+m[2])}-${pad(+m[1])}`;
    date = d;
  });
  for (const [w, day] of WEEK) cut(new RegExp(`\\s(?:в|во)?\\s?${w}\\S*\\s`, 'i'), () => { date = addDays(today, ((day - now.getDay() + 7) % 7) || 7); });
  cut(/\s(?:в|к)\s(\d{1,2})(?:[:.](\d{2}))?(?:\s?(?:ч|час|часа|часов))?\s/i, (m) => { if (+m[1] < 24) time = `${pad(+m[1])}:${m[2] || '00'}`; });
  cut(/\s(утром)\s/i, () => { time ||= '10:00'; });
  cut(/\s(днём|днем)\s/i, () => { time ||= '14:00'; });
  cut(/\s(вечером)\s/i, () => { time ||= '19:00'; });
  cut(/\s(?:по адресу|адрес:?)\s(.+)$/i, (m) => { address = m[1].trim(); });
  if (!address) cut(/\sна\s((?:ул\.?\s)?[А-ЯЁ][^,]*\d[^,]*?)\s*$/, (m) => { address = m[1].trim(); });
  const kind = (KIND_WORDS.find(([re]) => re.test(s)) || [, 'other'])[1];
  const low = s.toLowerCase();
  const client = clients.find((c) => { const first = c.name.split(' ')[0].toLowerCase(); return first.length >= 3 && low.includes(first.slice(0, Math.max(3, first.length - 1))); });
  const title = s.replace(/\s+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase());
  return { title, kind, clientId: client?.id || '', date, time, address };
}
