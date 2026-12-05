// Логика клиента без браузера: подбор объектов, «здоровье», сегменты, дубли и слияние.
// Чистые функции, проверяются node --test (client-logic.test.js).

// «до 14,5 млн» → 14 500 000; «85 тыс.» → 85 000; пусто → null
export function parseMoney(text) {
  const s = String(text || '').toLowerCase().replace(/\s/g, '').replace(',', '.');
  const m = s.match(/(\d+(?:\.\d+)?)(млн|тыс|т\.|к)?/);
  if (!m) return null;
  const k = m[2] === 'млн' ? 1e6 : m[2] ? 1e3 : 1;
  return Math.round(Number(m[1]) * k);
}

// «2-к, 55–65 м²» → '2'; «студия» → '0'; иначе null. Совпадает с полем rooms у объекта.
export function parseRooms(type) {
  const s = String(type || '').toLowerCase();
  if (s.includes('студ')) return '0';
  const m = s.match(/(\d)\s*-?\s*к/);
  return m ? String(Math.min(+m[1], 4)) : null;
}

// Последний этап воронки агента (закрепление). Число этапов настраивается — core/funnel.js меняет last.
export const FUNNEL = { last: 4 };

export const shortNameOf = (name = '') => { const [a, b] = String(name).split(' '); return b ? `${a} ${b[0]}.` : a; };

const stems = (text) => String(text || '').toLowerCase().replace(/ё/g, 'е').split(/[^a-zа-я0-9]+/).filter((w) => w.length >= 4).map((w) => w.slice(0, 5));

// Насколько объект подходит запросу клиента: очки и понятные причины. null — не подходит.
export function matchScore(client, object) {
  const d = object?.data || {};
  if (!d.price || object.status === 'archived') return null;
  const why = [];
  let s = 0;
  const max = parseMoney(client.budget);
  if (max) {
    if (d.price <= max * 1.02) { s += 40; why.push('в бюджете'); }
    else if (d.price <= max * 1.12) { s += 15; why.push('чуть выше бюджета'); }
    else return null;
  }
  const rooms = parseRooms(client.type);
  if (rooms != null && d.rooms != null) {
    if (rooms === String(d.rooms)) { s += 30; why.push(rooms === '0' ? 'студия' : `${rooms}-к`); }
    else s -= 15;
  }
  const want = stems(client.loc);
  const where = new Set(stems([d.city, d.address, d.complex].join(' ')));
  if (want.some((w) => where.has(w))) { s += 30; why.push('нужный район'); }
  if (client.pay && d.mortgage) { s += 10; why.push('ипотека'); }
  return s >= 40 ? { score: s, why } : null;
}

export const matchObjects = (client, objects) => objects.map((o) => ({ object: o, ...matchScore(client, o) })).filter((m) => m.score).sort((a, b) => b.score - a.score);
export const matchClients = (object, clients) => clients.map((c) => ({ client: c, ...matchScore(c, object) })).filter((m) => m.score).sort((a, b) => b.score - a.score);

// «Здоровье» клиента: одна метка из касаний, следующего шага, этапа и реакций на объекты.
export const HEALTH = { hot: ['Горячий', 'var(--g)'], ok: ['В работе', 'var(--l2)'], cooling: ['Остывает', 'var(--y)'], lost: ['Теряем', 'var(--r)'] };
export function health(client, { openTasks = 0, liked = 0 } = {}) {
  const days = client.lastTouchDays || 0;
  const why = [];
  if (days >= 9) why.push(`${days} дн. без касания`);
  if (!openTasks) why.push('нет следующего шага');
  if (liked) why.push(`понравилось объектов: ${liked}`);
  let level = 'ok';
  if (days >= 30 || (days >= 14 && !openTasks)) level = 'lost';
  else if (days >= 9 || !openTasks) level = 'cooling';
  else if (client.stage >= FUNNEL.last - 1 || liked) level = 'hot';
  return { level, label: HEALTH[level][0], color: HEALTH[level][1], why };
}

// Готовые сегменты списка клиентов. ctx(c) отдаёт { health, openTasks }.
export const SEGMENTS = [
  ['all', 'Все', () => true],
  ['hot', 'Горячие', (c, x) => x.health.level === 'hot'],
  ['cooling', 'Остывают', (c, x) => x.health.level === 'cooling' || x.health.level === 'lost'],
  ['quiet', 'Без касания 14+', (c) => (c.lastTouchDays || 0) >= 14],
  ['mortgage', 'Ипотека', (c) => !!String(c.pay || '').trim()],
  ['cheap', 'До 15 млн', (c) => (parseMoney(c.budget) || Infinity) <= 15e6],
  ['pin', 'Закрепление', (c) => c.stage === FUNNEL.last]
];
export function filterClients(clients, { segment = 'all', query = '' } = {}, ctx = () => ({ health: { level: 'ok' } })) {
  const pick = (SEGMENTS.find(([id]) => id === segment) || SEGMENTS[0])[2];
  const q = query.trim().toLowerCase();
  const qd = q.replace(/\D/g, '');
  return clients.filter((c) => pick(c, ctx(c)) && (!q || [c.name, ...phonesOf(c), c.loc, c.budget, c.type].join(' ').toLowerCase().includes(q) || (qd.length >= 3 && phonesOf(c).some((p) => String(p).replace(/\D/g, '').includes(qd)))));
}

// Телефоны клиента: основной phone + дополнительные phones (кнопка «Добавить номер»).
export const phonesOf = (c) => [c?.phone, ...(Array.isArray(c?.phones) ? c.phones : [])].filter((p) => String(p || '').trim());
export const phoneOk = (p) => String(p || '').replace(/\D/g, '').length === 11;
export const phoneKey = (p) => String(p || '').replace(/\D/g, '').slice(-10);
// Клиент, у которого есть хоть один из этих номеров
export const findByPhones = (clients, phones) => { const keys = new Set(phones.map(phoneKey).filter((k) => k.length === 10)); return clients.find((c) => phonesOf(c).some((p) => keys.has(phoneKey(p)))) || null; };

// Дубли: тот же телефон (последние 10 цифр) или то же имя.
const nameKey = (n) => String(n || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
export function findDuplicates(clients) {
  const pairs = [];
  for (let i = 0; i < clients.length; i++) for (let j = i + 1; j < clients.length; j++) {
    const a = clients[i], b = clients[j];
    const phone = !!findByPhones([b], phonesOf(a));
    const name = nameKey(a.name) && nameKey(a.name) === nameKey(b.name);
    if (phone || name) pairs.push({ a, b, reason: phone ? 'одинаковый телефон' : 'одинаковое имя' });
  }
  return pairs;
}
// Слияние: пустые поля основной карточки берутся из второй, этап — дальший, касание — свежее.
export function mergeClients(keep, drop) {
  const out = { ...keep };
  for (const [k, v] of Object.entries(drop)) if (k !== 'id' && (out[k] == null || String(out[k]).trim() === '') && v != null && String(v).trim() !== '') out[k] = v;
  out.stage = Math.max(keep.stage || 0, drop.stage || 0);
  out.lastTouchDays = Math.min(keep.lastTouchDays ?? Infinity, drop.lastTouchDays ?? Infinity);
  if (!Number.isFinite(out.lastTouchDays)) delete out.lastTouchDays;
  // Номера обеих карточек сохраняются, без повторов
  const seen = new Set([phoneKey(out.phone)]);
  out.phones = phonesOf(keep).concat(phonesOf(drop)).filter((p) => !seen.has(phoneKey(p)) && seen.add(phoneKey(p)));
  if (!out.phones.length) delete out.phones;
  if (drop.note && keep.note && drop.note !== keep.note) out.note = `${keep.note} · ${drop.note}`;
  return out;
}

// Связи между клиентами: у каждой есть обратная сторона.
export const RELATIONS = [['spouse', 'Супруг(а)', 'Супруг(а)'], ['coborrower', 'Созаёмщик', 'Созаёмщик'], ['referrer', 'Порекомендовал(а)', 'По рекомендации'], ['seller', 'Продаёт ему(ей)', 'Покупает у него(неё)']];
export const relationLabel = (kind, reverse) => { const r = RELATIONS.find(([k]) => k === kind); return r ? r[reverse ? 2 : 1] : kind; };

// Реакции клиента на объект
export const REACTIONS = [['match', 'Подходит'], ['shown', 'Показан'], ['liked', 'Нравится'], ['thinking', 'Думает'], ['disliked', 'Не подошёл']];
