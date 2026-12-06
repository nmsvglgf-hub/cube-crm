// Рынок по своей базе: цена за м² — медиана и разброс, сравнение объекта с похожими. Без DOM — проверяет market.test.js.

export function median(xs) {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0;
}

const perMeter = (d) => d.price / d.area;
// В выборку — только активные объекты на продажу с ценой и площадью; при повторе id берётся первый (своя правка раньше демо)
export function sample(objects) {
  const seen = new Set();
  return objects.filter((o) => !seen.has(o.id) && seen.add(o.id))
    .filter(({ status, data: d }) => status === 'active' && d.deal === 'sale' && d.area > 0 && d.price > 0);
}

// Группы по ключу (город, комнатность…): число объектов, медиана, мин и макс цены за м²
export function groupStats(objects, keyOf) {
  const groups = new Map();
  for (const o of sample(objects)) {
    const key = keyOf(o.data);
    groups.set(key, [...(groups.get(key) || []), perMeter(o.data)]);
  }
  return [...groups].map(([key, xs]) => ({ key, count: xs.length, median: Math.round(median(xs)), min: Math.round(Math.min(...xs)), max: Math.round(Math.max(...xs)) }))
    .sort((a, b) => b.count - a.count || String(a.key).localeCompare(String(b.key), 'ru'));
}

// Объект против рынка: медиана того же города и комнатности; если таких меньше 2 — весь город; меньше 2 — сравнивать не с чем
export function vsMarket(obj, objects) {
  const d = obj?.data;
  if (!d || !(d.area > 0) || !(d.price > 0)) return null;
  const city = d.city || '';
  const others = sample(objects).filter((o) => o.id !== obj.id && (o.data.city || '') === city);
  const same = others.filter((o) => o.data.kind === d.kind && o.data.rooms === d.rooms);
  const pool = same.length >= 2 ? same : others;
  if (pool.length < 2) return null;
  const m = median(pool.map((o) => perMeter(o.data)));
  return { median: Math.round(m), diff: Math.round((perMeter(d) / m - 1) * 100), count: pool.length, scope: pool === same ? 'rooms' : 'city' };
}
