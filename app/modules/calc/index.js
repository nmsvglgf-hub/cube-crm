// Модуль «Расчёт покупки»: ползунки параметров и сравнение четырёх способов.
import { backLink } from '../../core/ui.js';
import { scenarios } from './calc.js';

const INPUTS = [
  ['price', 'Цена квартиры', 5, 40, 0.5, (v) => `${String(v).replace('.', ',')} млн ₽`],
  ['down', 'Первый взнос', 10, 90, 5, (v) => `${v}%`],
  ['years', 'Срок ипотеки', 5, 30, 1, (v) => `${v} лет`],
  ['rate', 'Ставка рыночной ипотеки', 8, 28, 0.5, (v) => `${String(v).replace('.', ',')}%`],
  ['discount', 'Скидка за 100% оплату', 0, 15, 1, (v) => `${v}%`],
  ['markup', 'Удорожание при субсидии', 0, 15, 1, (v) => `${v}%`]
];
const BUDGET = 85000; // лимит платежа клиента — из карточки
const mln = (v) => (v / 1e6).toFixed(2).replace('.', ',') + ' млн';
const tys = (v) => (v <= 0 ? '—' : Math.round(v / 1000).toLocaleString('ru-RU') + ' тыс.');

function results(p, sel) {
  const sc = scenarios(p);
  const best = sc.reduce((a, b) => (b.total < a.total ? b : a));
  const max = Math.max(...sc.map((o) => o.total));
  const cur = sel || best.id;
  const bars = sc.map((o) => `<div style="display:flex;flex-direction:column;gap:4px"><div class="row-between" style="font-size:12px"><span style="font-weight:${o.id === best.id ? 600 : 400}">${o.name}</span><b>${mln(o.total)}</b></div><div style="height:10px;background:var(--bg);border-radius:var(--radius-sm);overflow:hidden"><span class="grow-x" style="display:block;height:100%;width:${Math.round(o.total / max * 100)}%;border-radius:var(--radius-sm);background:${o.id === best.id ? 'var(--ink)' : o.id === cur ? 'var(--l2)' : 'var(--l1)'}"></span></div></div>`).join('');
  const cards = sc.map((o) => {
    const over = o.monthly > BUDGET;
    return `<button class="card" data-opt="${o.id}" style="text-align:left;border:none;color:var(--tx);box-shadow:${o.id === cur ? 'inset 0 0 0 1.5px var(--l2)' : 'inset 0 0 0 1px var(--ln)'}">
      <div class="row-between"><b>${o.name}</b>${o.id === best.id ? '<span style="height:22px;padding:0 8px;border-radius:var(--radius);background:var(--ink);color:var(--onink);font-size:var(--fs-xs);display:flex;align-items:center">выгоднее всего</span>' : ''}</div>
      <span class="label">${o.terms}</span>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
        <div><div class="label" style="font-size:var(--fs-xs)">Сразу</div><b>${mln(o.upfront)}</b></div>
        <div><div class="label" style="font-size:var(--fs-xs)">В месяц</div><b style="color:${over ? 'var(--y)' : 'var(--tx)'}">${tys(o.monthly)}</b></div>
        <div><div class="label" style="font-size:var(--fs-xs)">Переплата</div><b>${o.over <= 0 ? '−' + mln(-o.over) : mln(o.over)}</b></div>
      </div>
      ${over ? `<span style="font-size:var(--fs-xs);color:var(--y)">Платёж выше лимита клиента ${BUDGET / 1000} тыс. в месяц</span>` : ''}
    </button>`;
  }).join('');
  return `<section class="card"><div class="row-between"><span class="label">Полная стоимость покупки</span><span class="label">меньше — лучше</span></div>${bars}</section>${cards}`;
}

export default {
  id: 'calc', title: 'Расчёт покупки', tab: 'clients', layout: 'mobile', chrome: false,

  render() {
    return `<div class="screen" style="padding-bottom:calc(110px + env(safe-area-inset-bottom))">
<div class="row-between">${backLink('#/client?id=a', 'Назад к клиенту')}<div style="text-align:center"><b>Расчёт покупки</b><div class="label" style="font-size:var(--fs-xs)">для Анны Ковалёвой</div></div><span style="width:44px"></span></div>
<section class="card">
  <span class="label">Параметры</span>
  ${INPUTS.map(([k, label, min, max, step]) => `<div><div class="row-between" style="font-size:13px"><label for="in-${k}">${label}</label><b data-shown="${k}"></b></div><input id="in-${k}" data-in="${k}" type="range" min="${min}" max="${max}" step="${step}" style="width:100%;height:44px;margin:0;accent-color:var(--ink);cursor:pointer"></div>`).join('')}
</section>
<div data-results style="display:flex;flex-direction:column;gap:12px"></div>
<p class="label" style="text-align:center;font-size:var(--fs-xs)">Расчёт ориентировочный: ставки и условия берутся из базы условий застройщиков, проверьте их перед отправкой клиенту. Это не финансовая рекомендация.</p>
<div class="bottom-bar" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
  <button class="btn ghost" style="height:52px;background:var(--s1)">Сохранить в карточку</button><button class="btn primary" style="height:52px">PDF клиенту</button>
</div>
</div>`;
  },

  mount(root) {
    const p = { price: 14.5, down: 30, years: 20, rate: 20.5, discount: 5, markup: 7 };
    let sel = null;
    const out = root.querySelector('[data-results]');
    const draw = () => {
      INPUTS.forEach(([k, , , , , fmt]) => { root.querySelector(`[data-shown="${k}"]`).textContent = fmt(p[k]); });
      out.innerHTML = results(p, sel);
    };
    INPUTS.forEach(([k]) => { root.querySelector(`[data-in="${k}"]`).value = p[k]; });
    root.addEventListener('input', (e) => { const k = e.target.dataset.in; if (k) { p[k] = Number(e.target.value); draw(); } });
    out.addEventListener('click', (e) => { const b = e.target.closest('[data-opt]'); if (b) { sel = b.dataset.opt; draw(); } });
    draw();
  }
};
