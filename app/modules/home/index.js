// Главный экран Mini App — дашборд агента.
import { clientFinance, rub } from '../../core/finance.js';
import { icon } from '../../core/icons.js';
import { activePlan } from '../../core/subscription.js';
import { planAllows } from '../../core/plans.js';
import { bellButton } from '../../core/notify.js';
import { logo, esc, toolsShortcut } from '../../core/ui.js';
import { columnStats } from '../../core/funnel-logic.js';
import { meAvatar } from '../../core/me.js';
import { clients, STAGES, offers } from '../../core/data.js';
import { listTasks } from '../../core/tasks.js';
import { allEvents, allTouches } from '../../core/client-links.js';
import { FUNNEL } from '../../core/client-logic.js';
import { touchSeries, dealConversion, avgCycle, daySummary, inText, deadlines, dayMonth, DEADLINE_COLOR } from '../../core/metrics.js';


function chart(period, sel) {
  const d = touchSeries(allTouches(), new Date(), period);
  const max = Math.max(...d.vals, d.goal) * 1.15, H = 80;
  const goalPx = Math.round(d.goal / max * H) + 18;
  const bars = d.vals.map((v, i) => {
    const fut = i >= d.future;
    const bg = fut ? 'var(--bg)' : i === d.cur ? 'var(--ink)' : v >= d.goal ? 'var(--l2)' : 'var(--s2)';
    return `<button class="hb" data-bar="${i}" aria-label="${d.labels[i]}: ${v}">
      <span class="hb-v" style="opacity:${sel === i || i === d.cur ? 1 : 0}">${fut ? '' : v}</span>
      <span class="hb-b${sel == null ? ' grow-y' : ''}" style="--i:${i};height:${fut ? 6 : Math.max(6, Math.round(v / max * H))}px;background:${bg};box-shadow:${fut ? 'inset 0 0 0 1px var(--ln)' : 'none'}"></span></button>`;
  }).join('');
  return `<div class="row-between"><div><div class="label">Касания клиентов</div><div style="font-size:13px">${d.sum}</div></div>
    <div class="seg"><button data-period="week" class="${period === 'week' ? 'on' : ''}">Неделя</button><button data-period="month" class="${period === 'month' ? 'on' : ''}">Месяц</button></div></div>
    <div class="hc"><span class="hc-goal" style="bottom:${goalPx}px"></span>${bars}</div>
    <div class="hc-l">${d.labels.map((l, i) => `<span style="color:${i === d.cur ? 'var(--tx)' : 'var(--mu)'}">${l}</span>`).join('')}</div>`;
}

function offerCard(i) {
  const o = offers[i];
  return `<div class="pop" style="display:flex;gap:10px"><span style="color:var(--link)">${icon('tag', 20)}</span>
    <div style="display:flex;flex-direction:column;gap:3px"><b style="font-weight:500">${esc(o.title)}</b><span class="label">${esc(o.meta)}</span><span style="font-size:12px">Подходит: ${esc(o.clients)}</span></div></div>
    <div style="display:flex;gap:8px"><a class="btn primary" href="#/calc">Расчёт</a><button class="btn" disabled title="Функция пока не подключена">Черновик · скоро</button><span style="flex:1"></span><button class="btn" data-next-offer aria-label="Следующее условие">${icon('next', 18)}</button></div>`;
}

export default {
  id: 'home', title: 'Главная', tab: 'home', layout: 'mobile',
  css: new URL('./style.css', import.meta.url).href,

  render() {
    const finance = clientFinance(clients);
    const open = clients.filter((c) => !c.outcome);
    const counts = STAGES.map((_, i) => open.filter((c) => c.stage === i).length);
    const sums = STAGES.map((_, i) => columnStats(open.filter((c) => c.stage === i), i).value);
    const silence = open.filter((c) => c.lastTouchDays >= 9).sort((a, b) => b.lastTouchDays - a.lastTouchDays);
    const all = listTasks(), day = daySummary(all);
    const conv = dealConversion(clients, FUNNEL.last), cycle = avgCycle(clients, allEvents());
    const dl = deadlines(clients, all);
    const ring = day.total ? Math.round(163 * (1 - day.done / day.total)) : 163;
    return `<div class="screen home">
<header class="row-between">
  <div style="display:flex;flex-direction:column;gap:8px">${logo(144)}<span class="label">${new Date().toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' })}</span></div>
  <div style="display:flex;gap:8px;align-items:center">${bellButton()}<a class="avatar tap" href="#/profile" aria-label="Личный профиль" style="width:44px;height:44px">${meAvatar(44)}</a></div>
</header>

<section class="card tone-sec">
  <div class="row-between" style="align-items:flex-start">
    <div><div class="label">Комиссия в работе</div><div style="font-size:30px;font-weight:600;letter-spacing:-.02em;white-space:nowrap">${rub(finance.pipeline)}</div><div class="label">По комиссиям из карточек</div></div>

  </div>
  <div class="kpi3"><div><b>${open.length}</b><span>клиентов в работе</span></div><div><b>${conv == null ? '—' : conv + '%'}</b><span>конверсия в сделку</span></div><div><b>${cycle == null ? '—' : cycle + ' дн.'}</b><span>${cycle == null ? 'цикл · нет закрытых' : 'цикл сделки'}</span></div></div>
</section>

${toolsShortcut()}

<a class="card tap" href="#/day-plan">
  <div class="row-between"><span class="label">Сегодня</span><b style="font-size:12px;font-weight:500">План дня ›</b></div>
  <div style="display:flex;align-items:center;gap:8px">
    <svg width="60" height="60" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="26" fill="none" stroke="var(--ln)" stroke-width="3"/><circle cx="30" cy="30" r="26" fill="none" stroke="var(--l2)" stroke-width="3" stroke-linecap="round" stroke-dasharray="163" stroke-dashoffset="${ring}" transform="rotate(-90 30 30)"/><text x="30" y="35" text-anchor="middle" font-size="14" font-weight="600" fill="var(--tx)">${day.done}/${day.total}</text></svg>
    <div class="cnt"><b style="color:var(--r)">${day.overdue}</b><span>просрочено</span></div><div class="cnt"><b>${day.timed}</b><span>по времени</span></div><div class="cnt"><b style="color:var(--y)">${day.silence}</b><span>тишина</span></div>
  </div>
  <div class="row-between" style="padding-top:12px;border-top:1px solid var(--ln);font-size:13px">${day.next ? `<b style="color:var(--link)">${day.next.time}</b><span style="flex:1">${esc(day.next.title)}</span><span class="label">${inText(day.inMin)}</span>` : '<span class="label">На сегодня задач по времени больше нет</span>'}</div>
</a>

<section class="card" data-chart></section>

<a class="card tap" href="#/kanban">
  <div class="row-between"><span class="label">Воронка · ${open.length} в работе</span><b style="font-size:12px;font-weight:500">Канбан ›</b></div>
  ${STAGES.map((s, i) => `<div class="fn"><span class="label" style="width:72px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(s)}">${esc(s.split(' / ')[0])}</span><div class="fn-t"><span style="width:${Math.round(counts[i] / Math.max(...counts) * 100)}%;background:${i === STAGES.length - 1 ? 'var(--g)' : i >= STAGES.length / 2 ? 'var(--l2)' : 'color-mix(in srgb, var(--l2) 45%, transparent)'}"></span></div><b>${counts[i]}</b><span class="label" style="width:72px;text-align:right;white-space:nowrap">${sums[i] ? rub(sums[i]) : '—'}</span></div>`).join('')}
</a>

<section class="card">
  <div class="row-between"><span class="label">Без касания · порог 14 дней</span><span class="label">дни</span></div>
  ${silence.length ? '' : '<span class="label">Со всеми клиентами были на связи в последние 9 дней</span>'}
  ${silence.map((c) => { const col = c.lastTouchDays > 14 ? 'var(--r)' : 'var(--y)'; return `<a href="#/client?id=${c.id}" style="display:flex;flex-direction:column;justify-content:center;gap:6px;min-height:44px"><div class="row-between" style="font-size:13px"><span>${esc(c.name)}</span><b style="color:${col}">${c.lastTouchDays} дн.</b></div><div class="sl"><span style="width:${Math.min(100, Math.round(c.lastTouchDays / 28 * 100))}%;background:${col}"></span><i></i></div></a>`; }).join('')}
</section>

<section class="card">
  <div style="display:flex;flex-direction:column;gap:2px"><span class="label">Ближайшие сроки · 14 дней</span><span class="label" style="font-size:var(--fs-xs)">брони, возвраты, важные задачи</span></div>
  <div class="tl"><span class="tl-now"></span>${dl.map((d) => `<span class="tl-m" style="left:${Math.round(d.day / 14 * 100)}%;border-color:${DEADLINE_COLOR[d.kind]}"></span>`).join('')}</div>
  ${dl.map((d) => `<a href="${d.clientId ? `#/client?id=${d.clientId}` : '#/day-plan'}" style="display:flex;gap:10px;font-size:13px"><b style="width:44px;font-size:12px;color:${DEADLINE_COLOR[d.kind]}">${dayMonth(d.date)}</b><span>${esc(d.text)}</span></a>`).join('') || '<span class="label">Сроков нет. Здесь появятся окончания броней из сделок, даты «Отложено до» и важные задачи</span>'}
</section>

${planAllows(activePlan(), 'comfort') ? `<section class="card tap" data-offers style="touch-action:pan-y">
  <div class="row-between"><span class="label">Условия · пример</span><span class="label" data-offer-n>1 / ${offers.length}</span></div>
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
