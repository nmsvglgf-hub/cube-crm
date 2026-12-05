import { annuity } from './calc.js';

// Суммы в копейках, последний платёж закрывает остаток после округления.
export function mortgageSchedule(price, deposit, rate, months) {
  if (![price, deposit, rate, months].every(Number.isFinite) || price <= 0 ||
      deposit < 0 || deposit >= price || rate < 0 || !Number.isInteger(months) || months < 1 || months > 360) return null;
  const loan = Math.round((price - deposit) * 100);
  if (loan < 1) return null;
  const monthly = Math.max(1, Math.round(annuity(loan, rate, months)));
  let balance = loan;
  let total = 0;
  let interest = 0;
  const rows = [];
  for (let month = 1; month <= months && balance > 0; month++) {
    const accrued = Math.round(balance * rate / 1200);
    const principal = month === months ? balance : Math.min(balance, Math.max(0, monthly - accrued));
    balance -= principal;
    interest += accrued;
    total += principal + accrued;
    rows.push({ month, payment: (principal + accrued) / 100, interest: accrued / 100, principal: principal / 100, balance: balance / 100 });
  }
  return { monthly: rows[0].payment, total: total / 100, loan: loan / 100, interest: interest / 100, rows };
}
