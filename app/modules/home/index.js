// Главный экран Mini App — дашборд агента.
import { clientFinance, rub } from '../../core/finance.js';
import { icon } from '../../core/icons.js';
import { activePlan } from '../../core/subscription.js';
import { planAllows } from '../../core/plans.js';
import { bellButton } from '../../core/notify.js';
import { themeToggle, logo, esc, toolsShortcut } from '../../core/ui.js';
import { clients, STAGES, funnelSums, pipelineTrend, offers, deadlines, tasks } from '../../core/data.js';

const WEEK = { labels: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], vals: [5, 7, 3, 0, 0, 0, 0], goal: 4, cur: 2, future: 3, sum: '15 из 28 · цель 4 в день' };
const MONTH = { labels: ['10 нояб', '17 нояб', '24 нояб', '1 дек'], vals: [18, 24, 21, 15], goal: 20, cur: 3, future: 99, sum: '78 за месяц · цель 20 в неделю' };

function chart(period, sel) {
  const d = period === 'week' ? WEEK : MONTH;
  const max = Math.max(...d.vals, d.goal) * 1.15, H = 80;
  const goalPx = Math.round(d.goal / max * H) + 18;
  const bars = d.vals.map((v, i) => {
    const fut = i >= d.future;
    const bg = fut ? 'var(--bg)' : i === d.cur ? 'var(--ink)' : v >= d.goal ? 'var(--l2)' : 'var(--s2)';
    return `<button class="hb" data-bar="${i}" aria-label="${d.labels[i]}: ${v}">
      <span class="hb-v" style="opacity:${sel === i || i === d.cur ? 1 : 0}">${fut ? '' : v}</span>
      <span class="hb-b${sel == null ? ' grow-y' : ''}" style="--i:${i};height:${fut ? 6 : Math.max(6, Math.round(v / max * H))}px;background:${bg};box-shadow:${fut ? 'inset 0 0 0 1px var(--ln)' : 'none'}"></span></button>`;
  }).join('');
  return `<div class="row-between"><div><div class="label">Касания клиентов · демо</div><div style="font-size:13px">${d.sum}</div></div>
    <div class="seg"><button data-period="week" class="${period === 'week' ? 'on' : ''}">Неделя</button><button data-period="month" class="${period === 'month' ? 'on' : ''}">Месяц</button></div></div>
    <div class="hc"><span class="hc-goal" style="bottom:${goalPx}px"></span>${bars}</div>
    <div class="hc-l">${d.labels.map((l, i) => `<span style="color:${i === d.cur ? 'var(--tx)' : 'var(--mu)'}">${l}</span>`).join('')}</div>`;
}

function offerCard(i) {
  const o = offers[i];
  return `<div class="pop" style="display:flex;gap:10px"><span style="color:var(--link)">${icon('tag', 20)}</span>
    <div style="display:flex;flex-direction:column;gap:3px"><b style="font-weight:500">${esc(o.title)}</b><span class="label">${esc(o.meta)}</span><span style="font-size:12px">Подходит: ${esc(o.clients)}</span></div></div>
    <div style="display:flex;gap:8px"><a class="btn primary" href="#/calc" style="display:flex;align-items:center">Расчёт</a><button class="btn" disabled title="Функция пока не подключена">Черновик · скоро</button><span style="flex:1"></span><button class="btn" data-next-offer aria-label="Следующее условие">${icon('next', 18)}</button></div>`;
}

export default {
  id: 'home', title: 'Главная', tab: 'home', layout: 'mobile',
  css: new URL('./style.css', import.meta.url).href,

  render() {
    const finance = clientFinance(clients);
    const pts = pipelineTrend.map((v, i) => [Math.round(4 + i * (122 / 7)), Math.round(52 - (v - 0.5) / 0.75 * 46)]);
    const line = pts.map((p) => p.join(',')).join(' ');
    const last = pts[pts.length - 1];
    const counts = STAGES.map((_, i) => clients.filter((c) => c.stage === i).length);
    const silence = clients.filter((c) => c.lastTouchDays >= 9).sort((a, b) => b.lastTouchDays - a.lastTouchDays);
    const overdue = tasks.filter((t) => t.overdue).length;
    const timed = tasks.filter((t) => t.time && !t.overdue).length;
    const silent = tasks.filter((t) => t.silence).length;
    return `<div class="screen home">
<header class="row-between">
  <div style="display:flex;flex-direction:column;gap:8px">${logo(144)}<span class="label">${new Date().toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' })}</span></div>
  <div style="display:flex;gap:8px;align-items:center">${themeToggle()}${bellButton()}<a class="avatar tap" href="#/profile" aria-label="Личный профиль" style="width:44px;height:44px">Я</a></div>
</header>

<section class="card">
  <div class="row-between" style="align-items:flex-start">
    <div><div class="label">Комиссия в работе</div><div style="font-size:30px;font-weight:600;letter-spacing:-.02em;white-space:nowrap">${rub(finance.pipeline)}</div><div class="label">По комиссиям из карточек</div></div>

  </div>
  <div class="kpi3"><div><b>${clients.length}</b><span>клиентов в работе</span></div><div><b>18%</b><span>конверсия · демо</span></div><div><b>11 дн.</b><span>цикл · демо</span></div></div>
</section>

${toolsShortcut()}

<a class="card tap" href="#/day-plan">
  <div class="row-between"><span class="label">Сегодня</span><b style="font-size:12px;font-weight:500">План дня ›</b></div>
  <div style="display:flex;align-items:center;gap:8px">
    <svg width="60" height="60" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="26" fill="none" stroke="var(--ln)" stroke-width="3"/><circle cx="30" cy="30" r="26" fill="none" stroke="var(--l2)" stroke-width="3" stroke-linecap="round" stroke-dasharray="163" stroke-dashoffset="109" transform="rotate(-90 30 30)"/><text x="30" y="35" text-anchor="middle" font-size="14" font-weight="600" fill="var(--tx)">2/${tasks.length}</text></svg>
    <div class="cnt"><b style="color:var(--r)">${overdue}</b><span>просрочено</span></div><div class="cnt"><b>${timed}</b><span>по времени</span></div><div class="cnt"><b style="color:var(--y)">${silent}</b><span>тишина</span></div>
  </div>
  <div class="row-between" style="padding-top:12px;border-top:1px solid var(--ln);font-size:13px"><b style="color:var(--link)">10:00</b><span style="flex:1">Договор Игорю П.</span><span class="label">через 1 ч 30 мин</span></div>
</a>

<section class="card" data-chart></section>

<a class="card tap" href="#/kanban">
  <div class="row-between"><span class="label">Воронка · ${clients.length} клиентов</span><b style="font-size:12px;font-weight:500">Канбан ›</b></div>
  ${STAGES.map((s, i) => `<div class="fn"><span class="label" style="width:88px">${s}</span><div class="fn-t"><span style="width:${Math.round(counts[i] / Math.max(...counts) * 100)}%;background:${i === 4 ? 'var(--g)' : i >= 2 ? 'var(--l2)' : 'var(--l1)'}"></span></div><b>${counts[i]}</b><span class="label" style="width:64px;text-align:right">${funnelSums[i]}</span></div>`).join('')}
</a>

<section class="card">
  <div class="row-between"><span class="label">Без касания · порог 14 дней</span><span class="label">дни</span></div>
  ${silence.map((c) => { const col = c.lastTouchDays > 14 ? 'var(--r)' : 'var(--y)'; return `<a href="#/client?id=${c.id}" style="display:flex;flex-direction:column;justify-content:center;gap:6px;min-height:44px"><div class="row-between" style="font-size:13px"><span>${esc(c.name)}</span><b style="color:${col}">${c.lastTouchDays} дн.</b></div><div class="sl"><span style="width:${Math.min(100, Math.round(c.lastTouchDays / 28 * 100))}%;background:${col}"></span><i></i></div></a>`; }).join('')}
</section>

<section class="card">
  <div class="row-between"><span class="label">Ближайшие сроки · 14 дней</span><span class="label">Демонстрация</span></div>
  <div class="tl"><span class="tl-now"></span>${deadlines.map((d) => `<span class="tl-m" style="left:${Math.round(d.day / 14 * 100)}%;border-color:${d.color}"></span>`).join('')}</div>
  ${deadlines.map((d) => `<div style="display:flex;gap:10px;font-size:13px"><b style="width:44px;font-size:12px;color:${d.color}">${d.date}</b><span>${esc(d.text)}</span></div>`).join('')}
</section>

${planAllows(activePlan(), 'comfort') ? `<section class="card tap" data-offers style="touch-action:pan-y">
  <div class="row-between"><span class="label">Условия · демонстрация</span><span class="label" data-offer-n>1 / ${offers.length}</span></div>
  <div data-offer>${offerCard(0)}</div>
</section>` : ''}
</div>`;
  },

  mount(root) {
    const st = { period: 'week', sel: null, offer: 0 };
    const chartEl = root.querySelector('[data-chart]');
    const drawChart = () => { chartEl.innerHTML = chart(st.period, st.sel); };
    drawChart();
    chartEl.addEventListener('click', (e) => {
      const p = e.target.closest('[data-period]');
      if (p) { st.period = p.dataset.period; st.sel = null; drawChart(); return; }
      const b = e.target.closest('[data-bar]');
      if (b) { const i = +b.dataset.bar; st.sel = st.sel === i ? null : i; drawChart(); }
    });
    const box = root.querySelector('[data-offers]');
    if (!box) return;
    const showOffer = () => {
      root.querySelector('[data-offer]').innerHTML = offerCard(st.offer);
      root.querySelector('[data-offer-n]').textContent = `${st.offer + 1} / ${offers.length}`;
    };
    const next = () => { st.offer = (st.offer + 1) % offers.length; showOffer(); };
    box.addEventListener('click', (e) => { if (e.target.closest('[data-next-offer]')) next(); });
    let x0 = null;
    box.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    box.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 40) next(); x0 = null; });
  }
};
