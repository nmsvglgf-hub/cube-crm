// Логика воронки без браузера: деньги по этапам, прогноз, застрявшие, конверсия, сроки брони.
// Чистые функции, проверяются node --test (funnel-logic.test.js).
import { parseMoney } from './client-logic.js';

// Вероятность дойти до сделки с каждого этапа: Лид, Подбор, Расчёт, Показ, Закрепление
export const STAGE_P = [0.1, 0.25, 0.4, 0.6, 0.9];
// Сколько дней на этапе нормально; дольше — «застрял»
export const STUCK_DAYS = [3, 7, 7, 14, 10];
// shortcut: если комиссия по сделке не заполнена, оцениваем 2% от цены; позже — ставка агента в настройках
export const COMMISSION_RATE = 0.02;
export const LOSS_REASONS = ['Дорого', 'Ушёл к другому агенту', 'Передумал покупать', 'Не одобрили ипотеку', 'Проблемы с документами', 'Другое'];

// Исходы клиента вне этапов: «Закрытые» и выпавшие из воронки
export const OUTCOMES = {
  won: { label: 'Закрытые', color: 'var(--g)' },
  postponed: { label: 'Отложено', color: 'var(--y)' },
  nocontact: { label: 'Не выходит на связь', color: 'var(--mu)' },
  lost: { label: 'Срыв', color: 'var(--r)' }
};
export const DROPPED = ['postponed', 'nocontact', 'lost'];
const shortDate = (iso) => new Date(iso + 'T00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
// «Сделка закрыта», «Отложено до 12 янв», «Срыв: Дорого»
export function outcomeLabel(o) {
  if (!o) return '';
  if (o.kind === 'won') return 'Сделка закрыта';
  if (o.kind === 'postponed') return o.until ? `Отложено до ${shortDate(o.until)}` : 'Отложено';
  if (o.kind === 'nocontact') return 'Не выходит на связь';
  return o.reason ? `Срыв: ${o.reason}` : 'Срыв';
}
// Отложенный клиент, к которому пора вернуться
export const isDue = (o, todayIso) => o?.kind === 'postponed' && !!o.until && o.until <= todayIso;

const DAY = 86400000;
const dayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const days = (from, to) => Math.round((dayOf(to) - dayOf(from)) / DAY);

export const dealValue = (c) => parseMoney(c.deal?.price || c.budget) || 0;
export function expectedFee(c) {
  const set = Number(c.commission);
  return set > 0 ? { value: set, estimated: false } : { value: Math.round(dealValue(c) * COMMISSION_RATE), estimated: true };
}

// Колонка: сколько клиентов, на какую сумму и сколько комиссии ждём с учётом вероятности этапа
export function columnStats(list, stage, today = new Date()) {
  return {
    count: list.length,
    value: list.reduce((s, c) => s + dealValue(c), 0),
    forecast: Math.round(list.reduce((s, c) => s + expectedFee(c).value, 0) * STAGE_P[stage]),
    stuck: list.filter((c) => isStuck(c, today)).length
  };
}

// shortcut: у старых карточек нет даты перехода на этап — берём дни без касания, пока не сменят этап
export function daysInStage(c, today = new Date()) {
  if (c.stageAt) return Math.max(0, days(c.stageAt, today));
  return Number.isFinite(c.lastTouchDays) ? c.lastTouchDays : null;
}
export const isStuck = (c, today = new Date()) => (daysInStage(c, today) ?? 0) > STUCK_DAYS[c.stage];

// Конверсия по этапам и средний срок этапа.
// events — записи ленты { clientId, type: 'stage', ref: '<номер этапа>', at }.
export function conversion(clients, events, n = STAGE_P.length) {
  const byClient = new Map();
  for (const e of events) if (e.type === 'stage' && e.ref !== '' && e.ref != null) (byClient.get(e.clientId) || byClient.set(e.clientId, []).get(e.clientId)).push(e);
  const reached = Array(n).fill(0), spent = Array.from({ length: n }, () => []);
  for (const c of clients) {
    const own = (byClient.get(c.id) || []).sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const top = Math.max(c.stage || 0, ...own.map((e) => +e.ref));
    for (let i = 0; i <= top && i < n; i++) reached[i]++;
    for (let k = 0; k + 1 < own.length; k++) spent[+own[k].ref]?.push(days(own[k].at, own[k + 1].at));
  }
  return reached.map((r, i) => ({
    stage: i,
    reached: r,
    next: i + 1 < n && r ? Math.round(reached[i + 1] / r * 100) : null,
    avgDays: spent[i].length ? Math.round(spent[i].reduce((s, d) => s + d, 0) / spent[i].length) : null
  }));
}

// Срок брони или аванса из даты поля ввода: «12 дек» и сколько дней осталось
export function untilInfo(isoDate, today = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate || '')) return null;
  const d = new Date(isoDate + 'T00:00');
  return { until: d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', ''), daysLeft: days(today, d) };
}

// Причины отказов: сколько раз и на каком этапе чаще
export function lossReport(clients) {
  const out = new Map();
  for (const c of clients) {
    if (c.outcome?.kind !== 'lost') continue;
    const r = out.get(c.outcome.reason) || { reason: c.outcome.reason, count: 0, stages: {} };
    r.count++; r.stages[c.stage] = (r.stages[c.stage] || 0) + 1;
    out.set(r.reason, r);
  }
  return [...out.values()].sort((a, b) => b.count - a.count);
}

// ── Своя воронка агента ──
export const FUNNEL_LIMITS = { min: 3, max: 7, name: 24 };
// Приводит настройку к рабочему виду: имена без пустых, вероятность 0–100 %, норма 1–365 дней.
export function normalizeFunnel(list) {
  const out = (Array.isArray(list) ? list : []).map((s, i) => ({
    id: String(s.id || `s${i}`),
    name: String(s.name || '').trim().slice(0, FUNNEL_LIMITS.name),
    p: Math.min(100, Math.max(0, Math.round(Number(s.p) || 0))),
    stuck: Math.min(365, Math.max(1, Math.round(Number(s.stuck) || 1)))
  }));
  if (out.length < FUNNEL_LIMITS.min) return { error: `Нужно не меньше ${FUNNEL_LIMITS.min} этапов` };
  if (out.length > FUNNEL_LIMITS.max) return { error: `Не больше ${FUNNEL_LIMITS.max} этапов` };
  if (out.some((s) => !s.name)) return { error: 'У каждого этапа должно быть название' };
  const names = out.map((s) => s.name.toLowerCase());
  if (new Set(names).size !== names.length) return { error: 'Названия этапов не должны повторяться' };
  return { stages: out };
}
// Куда переходят клиенты при смене этапов: этап остался — на его новое место,
// удалён — на ближайший оставшийся этап перед ним (или на первый).
export function remapStages(oldIds, newIds) {
  return oldIds.map((id, i) => {
    for (let k = i; k >= 0; k--) { const j = newIds.indexOf(oldIds[k]); if (j >= 0) return j; }
    return 0;
  });
}
