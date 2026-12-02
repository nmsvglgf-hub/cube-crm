// Чистые функции расчёта способов покупки. Без DOM — их проверяет calc.test.js.

// Аннуитетный платёж в месяц.
export function annuity(principal, ratePct, months) {
  if (principal <= 0) return 0;
  const r = ratePct / 100 / 12;
  if (r === 0) return principal / months;
  return principal * r / (1 - Math.pow(1 + r, -months));
}

// p: { price (млн), down (%), years, rate (%), discount (%), markup (%) }
export function scenarios(p) {
  const P = p.price * 1e6;
  const n = p.years * 12;
  const dn = p.down / 100;
  const cash = P * (1 - p.discount / 100);
  const m1 = annuity(P * (1 - dn), p.rate, n);
  const P2 = P * (1 + p.markup / 100);
  const m2 = annuity(P2 * (1 - dn), 6, n);
  const P3 = P * 1.03;
  const instDown = Math.max(dn, 0.3);
  const m3 = P3 * (1 - instDown) / 24;
  return [
    { id: 'cash', name: '100% оплата', terms: `Скидка ${p.discount}% за полную оплату`, upfront: cash, monthly: 0, total: cash },
    { id: 'mortgage', name: 'Рыночная ипотека', terms: `${String(p.rate).replace('.', ',')}% на ${p.years} лет, взнос ${p.down}%`, upfront: P * dn, monthly: m1, total: P * dn + m1 * n },
    { id: 'family', name: 'Семейная ипотека 6%', terms: `Цена выше на ${p.markup}% (удорожание от застройщика)`, upfront: P2 * dn, monthly: m2, total: P2 * dn + m2 * n },
    { id: 'install', name: 'Рассрочка 0% на 24 мес.', terms: 'Цена +3%, взнос от 30%', upfront: P3 * instDown, monthly: m3, total: P3 }
  ].map((o) => ({ ...o, over: o.total - P }));
}
