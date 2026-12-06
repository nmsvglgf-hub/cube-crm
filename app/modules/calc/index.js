import { backLink } from '../../core/ui.js';
import { formatMoneyInput, parseMoneyInput } from '../../core/finance.js';
import { mortgageSchedule } from './mortgage.js';
import { scenarios } from './calc.js';
import { copyText, shareTelegram } from '../../core/telegram.js';
import { byId } from '../../core/data.js';
import { parseMoney } from '../../core/client-logic.js';
import { addEvent } from '../../core/client-links.js';
import { esc } from '../../core/ui.js';

// Калькулятор с клиентом (#/calc?client=<id>): стоимость — из бюджета, взнос — из карточки.
const start = (c) => {
  const price = parseMoney(c?.budget);
  const fee = parseMoney(c?.fee);
  return { price: price || null, deposit: price ? (fee && fee < price ? fee : Math.round(price * 0.2)) : null };
};

const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const rub = (value) => money.format(value);
const rows = [
  { key: 'price', label: 'Стоимость недвижимости, ₽', initial: 8000000, min: 500000, max: 50000000, step: 50000, unit: 'money' },
  { key: 'deposit', label: 'Первоначальный взнос, ₽', initial: 2000000, min: 0, max: 8000000, step: 10000, unit: 'money' },
  { key: 'years', label: 'Срок кредита, лет', initial: 20, min: 1, max: 30, step: 1 },
  { key: 'rate', label: 'Годовая ставка, %', initial: 15, min: 0, max: 40, step: 0.1 }
];

export default {
  id: 'calc', title: 'Калькулятор ипотеки', layout: 'web',
  css: new URL('./style.css', import.meta.url).href,
  render(params = {}) {
    const c = byId(params.client);
    const init = start(c);
    const value = (row) => init[row.key] ?? row.initial;
    return `<div class="screen web mortgage-screen">
      <header class="mortgage-header">${backLink(c ? `#/client?id=${encodeURIComponent(c.id)}` : '#/tools')}<h1 class="h1">Калькулятор ипотеки</h1></header>
      ${c ? `<div class="card calc-client"><span>Расчёт для <button class="peek-name" data-peek="${esc(c.id)}">${esc(c.name)}</button> · бюджет ${esc(c.budget || 'не указан')}${c.fee ? ` · взнос ${esc(c.fee)}` : ''}</span><button class="btn primary" data-save-calc>Сохранить в ленту клиента</button><span class="label" data-saved role="status"></span></div>` : ''}
      <div class="mortgage-layout">
        <section class="card mortgage-inputs" aria-label="Параметры ипотеки">
          ${rows.map((row) => `<div class="mortgage-field">
            <label for="mortgage-${row.key}">${row.label}</label>
            <input id="mortgage-${row.key}" class="input" type="text" inputmode="decimal" data-value="${row.key}" value="${formatMoneyInput(value(row))}">
            <input type="range" min="${row.min}" max="${row.key === 'price' ? Math.max(row.max, value(row)) : row.max}" step="${row.step}" value="${value(row)}" data-range="${row.key}" aria-label="${row.label} — ползунок">
            ${row.key === 'deposit' ? '<span class="label" data-share></span>' : ''}
          </div>`).join('')}
        </section>
        <section class="card mortgage-result" aria-label="Результат расчёта">
          <span class="label">Ежемесячный платёж</span>
          <strong data-payment>—</strong>
          <dl><div><dt>Сумма кредита</dt><dd data-loan>—</dd></div><div><dt>Переплата по процентам</dt><dd data-interest>—</dd></div><div><dt>Всего банку</dt><dd data-total>—</dd></div></dl>
          <p data-result-error role="status" hidden></p>
          <a class="btn primary" href="#mortgage-schedule" data-show-schedule>График платежей</a>
          <p class="label">Расчёт по введённой ставке. Страховка и комиссии не учитываются.</p>
        </section>
      </div>
      <section class="card ways" aria-label="Способы покупки" data-ways>
        <div class="row-between ways-head"><div><h2 class="h2">Способы покупки</h2><p class="label">Сколько нужно на старте, в месяц и всего — по одной цене объекта.</p></div>
          <div class="ways-params"><label>Скидка за 100% оплату, %<input class="input" type="text" inputmode="decimal" data-way="discount" value="5"></label>
          <label>Удорожание при семейной, %<input class="input" type="text" inputmode="decimal" data-way="markup" value="7"></label></div></div>
        <div class="ways-grid" data-ways-list></div>
        <div class="ways-actions"><button class="btn ghost" type="button" data-ways-copy>Копировать</button><button class="btn ghost" type="button" data-ways-tg>Отправить в Telegram</button><button class="btn ghost" type="button" data-ways-print>Сохранить PDF</button><span class="label" role="status" data-ways-status></span></div>
        <p class="label">Семейная ипотека — 6% на тот же срок, рассрочка — 24 месяца, цена +3%, взнос от 30%. Условия банков и застройщиков уточняйте.</p>
      </section>
      <details class="card mortgage-schedule" id="mortgage-schedule" data-schedule>
        <summary>График платежей</summary>
        <div class="mortgage-scroll" tabindex="0" aria-label="Таблица платежей">
          <table><thead><tr><th>Месяц</th><th>Платёж</th><th>Проценты</th><th>Основной долг</th><th>Остаток долга</th></tr></thead><tbody data-payments></tbody></table>
        </div>
      </details>
    </div>`;
  },
  mount(outlet, params = {}) {
    const root = outlet.querySelector('.mortgage-screen');
    const client = byId(params.client);
    const field = (key) => root.querySelector(`[data-value="${key}"]`);
    const range = (key) => root.querySelector(`[data-range="${key}"]`);
    const schedule = root.querySelector('[data-schedule]');
    const show = root.querySelector('[data-show-schedule]');
    function renderResult() {
      const price = parseMoneyInput(field('price').value);
      const deposit = parseMoneyInput(field('deposit').value) === '' ? 0 : parseMoneyInput(field('deposit').value);
      const years = parseMoneyInput(field('years').value);
      const rate = parseMoneyInput(field('rate').value);
      range('deposit').max = price > 0 ? price : 1;
      for (const { key } of rows) {
        const value = parseMoneyInput(field(key).value);
        if (typeof value === 'number' && Number.isFinite(value)) range(key).value = value;
      }
      root.querySelector('[data-share]').textContent = price > 0 && Number.isFinite(deposit)
        ? `${(deposit / price * 100).toLocaleString('ru-RU', { maximumFractionDigits: 1 })}% от стоимости` : '';
      const result = Number.isFinite(rate) && rate >= 0 && rate <= 100 && price <= 1000000000
        ? mortgageSchedule(price, deposit, rate, years * 12) : null;
      const error = root.querySelector('[data-result-error]');
      error.hidden = !!result;
      error.textContent = result ? '' : 'Проверьте стоимость, взнос меньше стоимости, срок до 30 лет и ставку от 0 до 100%.';
      for (const [key, property] of [['payment', 'monthly'], ['loan', 'loan'], ['interest', 'interest'], ['total', 'total']]) {
        root.querySelector(`[data-${key}]`).textContent = result ? rub(result[property]) : '—';
      }
      schedule.hidden = !result;
      show.hidden = !result;
      root.querySelector('[data-payments]').innerHTML = result ? result.rows.map((row) =>
        `<tr><th scope="row">${row.month}</th>${[row.payment, row.interest, row.principal, row.balance].map((value) => `<td>${rub(value)}</td>`).join('')}</tr>`).join('') : '';
    }
    root.addEventListener('input', (event) => {
      const { range: key, value } = event.target.dataset;
      if (key) field(key).value = formatMoneyInput(event.target.value);
      if (key || value) renderResult();
    });
    root.addEventListener('focusout', (event) => {
      if (event.target.hasAttribute('data-value')) event.target.value = formatMoneyInput(event.target.value);
    });
    root.querySelector('[data-save-calc]')?.addEventListener('click', () => {
      const pay = root.querySelector('[data-payment]').textContent;
      if (!client || pay === '—') return;
      const easiest = ways.filter((w) => w.monthly).reduce((a, b) => (!a || b.upfront < a.upfront ? b : a), null);
      addEvent(client.id, 'calc', `Расчёт ипотеки: ${field('price').value} ₽, взнос ${field('deposit').value} ₽, ${field('years').value} лет под ${field('rate').value}% — платёж ${pay}${easiest ? `. Меньше всего на старте: ${easiest.name}, ${rub(Math.round(easiest.upfront))}` : ''}`);
      root.querySelector('[data-saved]').textContent = 'Сохранено в ленту клиента';
    });
    show.addEventListener('click', (event) => {
      event.preventDefault();
      schedule.open = true;
      schedule.scrollIntoView({ block: 'nearest' });
      schedule.querySelector('summary').focus();
    });
    // Способы покупки — из тех же стоимости, взноса, срока и ставки
    let ways = [];
    const waysBox = root.querySelector('[data-ways]');
    const wayStatus = root.querySelector('[data-ways-status]');
    function renderWays() {
      const price = parseMoneyInput(field('price').value), deposit = parseMoneyInput(field('deposit').value) || 0;
      const years = parseMoneyInput(field('years').value), rate = parseMoneyInput(field('rate').value);
      const num = (k, d) => { const v = parseMoneyInput(root.querySelector(`[data-way="${k}"]`).value); return Number.isFinite(v) && v >= 0 && v < 100 ? v : d; };
      const ok = price > 0 && deposit < price && Number.isInteger(years) && years >= 1 && years <= 30 && Number.isFinite(rate) && rate >= 0 && rate <= 100;
      waysBox.hidden = !ok;
      if (!ok) return;
      ways = scenarios({ price: price / 1e6, down: deposit / price * 100, years, rate, discount: num('discount', 5), markup: num('markup', 7) });
      // Полная оплата всегда дешевле в итоге; для клиента без всей суммы важно, где меньше на старте
      const min = (list, k) => list.reduce((a, b) => (b[k] < a[k] ? b : a));
      const cheapest = min(ways, 'total'), easiest = min(ways.filter((w) => w.monthly), 'upfront');
      const badge = (w) => [w === cheapest && 'Дешевле всего в итоге', w === easiest && 'Меньше всего на старте'].filter(Boolean).join(' · ');
      root.querySelector('[data-ways-list]').innerHTML = ways.map((w) => `<div class="ways-item${badge(w) ? ' best' : ''}">
        <div class="row-between"><b>${w.name}</b>${badge(w) ? `<span class="ways-badge">${badge(w)}</span>` : ''}</div>
        <span class="label">${esc(w.terms)}</span>
        <dl><div><dt>На старте</dt><dd>${rub(Math.round(w.upfront))}</dd></div><div><dt>В месяц</dt><dd>${w.monthly ? rub(Math.round(w.monthly)) : '—'}</dd></div>
        <div><dt>Всего</dt><dd>${rub(Math.round(w.total))}</dd></div><div><dt>${w.over < 0 ? 'Экономия' : 'Переплата'}</dt><dd>${rub(Math.abs(Math.round(w.over)))}</dd></div></dl></div>`).join('');
    }
    const waysText = () => [`Сравнение способов покупки · ${field('price').value} ₽`, ...ways.map((w) =>
      `${w.name} (${w.terms}): на старте ${rub(Math.round(w.upfront))}${w.monthly ? `, в месяц ${rub(Math.round(w.monthly))}` : ''}, всего ${rub(Math.round(w.total))}`)].join('\n');
    root.addEventListener('input', (event) => { if (event.target.dataset.way || event.target.dataset.value || event.target.dataset.range) renderWays(); });
    root.querySelector('[data-ways-copy]').addEventListener('click', async () => { wayStatus.textContent = await copyText(waysText()) ? 'Скопировано' : 'Не удалось скопировать'; });
    root.querySelector('[data-ways-tg]').addEventListener('click', () => shareTelegram(waysText()));
    root.querySelector('[data-ways-print]').addEventListener('click', () => window.print());
    renderResult();
    renderWays();
  }
};
