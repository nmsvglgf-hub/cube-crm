// Денежные показатели: только явные суммы и даты из карточек, в рублях.
export const rub = (value) => new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2, notation: 'compact' }).format(value);
// В поле ввода сохраняем десятичную часть и разделяем тысячи обычным пробелом.
export function formatMoneyInput(value) {
  const text = String(value ?? '').replace(/\s/g, '').replace('.', ',');
  const match = text.match(/^(-?)(\d*)(,\d*)?$/);
  if (!match) return String(value ?? '');
  return match[1] + match[2].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (match[3] || '');
}
// В хранилище — сумма без разделителей разрядов. Неверный ввод не превращаем в ноль.
export function parseMoneyInput(value) {
  const text = String(value ?? '').replace(/\s/g, '').replace(',', '.');
  if (!text) return '';
  if (!/^-?(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(text)) return NaN;
  return Number(text);
}
const amount = (v) => Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v) * 100) / 100 : 0;
const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const validDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
export function clientFinance(clients, today = new Date()) {
  const months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth() + i - 2, 1);
    return { key: monthKey(date), label: date.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', ''), title: date.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }), current: i === 2, received: 0, expected: 0, entries: [] };
  });
  let pipeline = 0, missing = 0;
  for (const c of clients) {
    const total = amount(c.commission), paid = amount(c.commissionReceived), left = Math.max(0, total - paid);
    pipeline += left;
    if ((!total && !paid) || (left && !validDate(c.commissionExpectedDate)) || (paid && !validDate(c.commissionReceivedDate))) missing++;
    for (const [kind, value, date] of [['received', paid, c.commissionReceivedDate], ['expected', left, c.commissionExpectedDate]]) {
      if (!value || !validDate(date)) continue;
      const month = months.find((m) => m.key === date.slice(0, 7));
      if (!month) continue;
      month[kind] += value;
      month.entries.push({ clientId: c.id, name: c.name, kind, value, date });
    }
  }
  const received = months.reduce((s, m) => s + m.received, 0), expected = months.reduce((s, m) => s + m.expected, 0);
  const payments = months.flatMap((m) => m.entries).filter((e) => e.kind === 'received');
  return { months, received, expected, pipeline, missing, average: payments.length ? received / payments.length : 0 };
}
