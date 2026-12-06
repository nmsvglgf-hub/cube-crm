// Подстановка в шаблон: [ключ] → значение; неизвестное или пустое остаётся в скобках, чтобы агент заметил и дописал.
export const fill = (template, values) =>
  String(template).replace(/\[([^\]]+)\]/g, (whole, key) => {
    const v = values[key.trim().toLowerCase()];
    return v == null || v === '' ? whole : String(v);
  });

// Что ещё осталось заполнить руками
export const gaps = (text) => [...new Set([...String(text).matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]))];

// Сумма прописью для договоров: 14500000 → «четырнадцать миллионов пятьсот тысяч рублей 00 копеек»
const ONES = [['', 'один', 'два'], ['', 'одна', 'две']];
const W = {
  u: ['', '', '', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'],
  t: ['десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'],
  d: ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'],
  h: ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот']
};
const plural = (n, [one, few, many]) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);
function triad(n, female) {
  const h = Math.floor(n / 100), rest = n % 100, d = Math.floor(rest / 10), u = rest % 10;
  const unit = u <= 2 ? ONES[female ? 1 : 0][u] : W.u[u];
  return [W.h[h], rest >= 10 && rest < 20 ? W.t[rest - 10] : [W.d[d], unit].filter(Boolean).join(' ')].filter(Boolean).join(' ');
}
const SCALES = [[['', '', ''], false], [['тысяча', 'тысячи', 'тысяч'], true], [['миллион', 'миллиона', 'миллионов'], false], [['миллиард', 'миллиарда', 'миллиардов'], false]];
export function amountWords(sum) {
  if (!Number.isFinite(sum) || sum < 0 || sum >= 1e12) return '';
  let rub = Math.floor(sum);
  const kop = Math.round((sum - rub) * 100);
  const parts = [];
  for (let i = 0; rub > 0; i++, rub = Math.floor(rub / 1000)) {
    const n = rub % 1000;
    if (n) parts.unshift([triad(n, SCALES[i][1]), plural(n, SCALES[i][0])].filter(Boolean).join(' '));
  }
  const whole = Math.floor(sum);
  return `${parts.join(' ') || 'ноль'} ${plural(whole, ['рубль', 'рубля', 'рублей'])} ${String(kop).padStart(2, '0')} ${plural(kop, ['копейка', 'копейки', 'копеек'])}`;
}
