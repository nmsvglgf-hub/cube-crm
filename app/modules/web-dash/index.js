// Главная веб-версии: показатели, деньги, задачи, новости, воронка, внимание.
import { esc } from '../../core/ui.js';
import { bellButton } from '../../core/notify.js';
import { clients, STAGES, funnelSums, pipelineTrend, money, tasks, news, deadlines } from '../../core/data.js';

function moneyBars(sel, grow = false) {
  const H = 130, max = 0.6;
  return money.map(([label, v, fact], i) => `<button data-m="${i}" class="wd-bar" aria-label="${label}: ${(v * 1000).toFixed(0)} тыс. ₽, ${fact ? 'получено' : 'прогноз'}">
    <span style="font-size:12px;font-weight:600;opacity:${sel === i || (sel == null && i === 3) ? 1 : 0}">${(v * 1000).toFixed(0)} тыс.</span>
    <span class="${grow ? 'grow-y' : ''}" style="--i:${i};width:100%;max-width:56px;height:${Math.round(v / max * H)}px;border-radius:var(--radius) 10px 4px 4px;background:${fact ? 'var(--ink)' : 'color-mix(in srgb,var(--l2) 14%,transparent)'};box-shadow:${fact ? 'none' : 'inset 0 0 0 1.5px var(--l2)'}"></span>
    <span class="label">${label}</span></button>`).join('');
}

export default {
  id: 'web-dash', title: 'Главная (веб)', layout: 'web',
  css: new URL('./style.css', import.meta.url).href,

  render() {
    const spark = pipelineTrend.map((v, i) => `${Math.round(3 + i * (104 / 7))},${Math.round(41 - (v - 0.5) / 0.75 * 38)}`).join(' ');
    const counts = STAGES.map((_, i) => clients.filter((c) => c.stage === i).length);
    const silence = clients.filter((c) => c.lastTouchDays >= 9).sort((a, b) => b.lastTouchDays - a.lastTouchDays);
    const timed = tasks.filter((t) => !t.silence);
    return `<div class="screen web" style="gap:16px">
<header style="display:flex;flex-wrap:wrap;align-items:center;gap:12px 16px">
  <div style="display:flex;flex-direction:column;gap:2px;flex:1 1 320px"><span class="h1" style="font-size:28px">Среда, 2 декабря</span><span class="label" style="font-size:14px">${tasks.length} дел на сегодня · 1 просрочено · ${silence.length} клиента без касания</span></div>
  <input class="input" placeholder="Клиент, ЖК или задача" aria-label="Поиск" style="flex:0 1 320px;min-width:200px">${bellButton()}
</header>

<div class="wd-kpi">
  <div class="card"><span class="label">Комиссия в работе</span><div class="row-between" style="align-items:flex-end"><div><div style="font-size:30px;font-weight:600;white-space:nowrap">1,2 млн ₽</div><div style="font-size:12px;color:var(--g)">+14% за неделю</div></div><svg width="110" height="44" viewBox="0 0 110 44" aria-hidden="true"><polyline points="${spark}" fill="none" stroke="var(--l2)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg></div></div>
  <div class="card"><span class="label">Закреплений в декабре</span><div><b style="font-size:30px;font-weight:600">1</b> <span class="label">из цели 3</span></div><div class="wd-prog"><span style="width:33%"></span></div></div>
  <div class="card"><span class="label">Клиенты в работе</span><div><b style="font-size:30px;font-weight:600">${clients.length}</b> <span style="font-size:12px;color:var(--g)">+2 за неделю</span></div><div style="display:flex;gap:3px;height:6px">${counts.map((n, i) => `<span style="flex:${n};border-radius:var(--radius-sm);background:${i === 4 ? 'var(--g)' : i >= 2 ? 'var(--l2)' : 'var(--l1)'}"></span>`).join('')}</div></div>
  <div class="card"><span class="label">Касания за неделю</span><div style="display:flex;align-items:center;gap:14px"><svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="24" fill="none" stroke="var(--ln)" stroke-width="4"/><circle cx="28" cy="28" r="24" fill="none" stroke="var(--l2)" stroke-width="4" stroke-linecap="round" stroke-dasharray="151" stroke-dashoffset="70" transform="rotate(-90 28 28)"/></svg><div><b style="font-size:24px;font-weight:600">15 / 28</b><div class="label">цель 4 в день</div></div></div></div>
</div>

<div class="wd-row">
  <section class="card" style="flex:2 1 560px">
    <div class="row-between" style="flex-wrap:wrap"><div><div class="h2">Деньги</div><div class="label">Полученная комиссия и прогноз по сделкам в работе</div></div>
    <div class="label" style="display:flex;gap:14px"><span><span class="dot" style="border-radius:var(--radius-sm);background:var(--ink)"></span> получено</span><span><span class="dot" style="border-radius:var(--radius-sm);box-shadow:inset 0 0 0 1.5px var(--l2)"></span> прогноз</span></div></div>
    <div data-money style="display:flex;align-items:flex-end;gap:14px;height:190px">${moneyBars(null, true)}</div>
    <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding-top:12px;border-top:1px solid var(--ln)">
      <div><div class="label">Получено за 3 мес.</div><b style="font-size:18px">1,33 млн ₽</b></div><div><div class="label">Прогноз на 3 мес.</div><b style="font-size:18px">1,05 млн ₽</b></div><div><div class="label">Средняя комиссия</div><b style="font-size:18px">440 тыс. ₽</b></div>
    </div>
  </section>
  <section class="card" style="flex:1 1 320px">
    <div class="row-between"><span class="h2">Задачи на сегодня</span><span class="label" data-done>0 из ${timed.length}</span></div>
    ${timed.map((t) => `<div style="display:flex;align-items:center;gap:12px"><button class="chk" data-task="${t.id}" aria-label="Отметить выполненной"><i></i></button><b style="width:44px;font-size:12px;color:${t.overdue ? 'var(--r)' : 'var(--mu)'}">${t.time}</b><span data-tt="${t.id}" style="flex:1">${esc(t.title)}</span></div>`).join('')}
    <a href="#/day-plan" style="font-size:13px;color:var(--link);font-weight:500">Весь план дня ›</a>
  </section>
</div>

<div class="wd-row">
  <section class="card" style="flex:1 1 380px">
    <div class="row-between"><span class="h2">Новости и условия</span><span class="label">из базы условий</span></div>
    ${news.map((n) => `<div style="display:flex;flex-direction:column;gap:4px;padding-bottom:12px;border-bottom:1px solid var(--ln)"><div style="display:flex;gap:8px;font-size:var(--fs-xs)"><span style="padding:2px 8px;border-radius:var(--radius);box-shadow:inset 0 0 0 1px var(--l2)">${n.tag}</span><span class="label">${n.date}</span></div><b style="font-weight:500">${esc(n.title)}</b>${n.match ? `<span style="font-size:12px;color:var(--link)">${esc(n.match)}</span>` : ''}</div>`).join('')}
  </section>
  <a class="card tap" href="#/kanban" style="flex:1 1 300px">
    <div class="row-between"><span class="h2">Воронка</span><span style="font-size:13px;color:var(--link);font-weight:500">Канбан ›</span></div>
    ${STAGES.map((s, i) => `<div style="display:flex;align-items:center;gap:10px"><span class="label" style="width:88px">${s}</span><div style="flex:1;height:22px;background:var(--bg);border-radius:var(--radius-sm);overflow:hidden"><span class="grow-x" style="--i:${i};display:block;height:100%;width:${Math.round(counts[i] / Math.max(...counts) * 100)}%;border-radius:var(--radius-sm);background:${i === 4 ? 'var(--g)' : i >= 2 ? 'var(--l2)' : 'var(--l1)'}"></span></div><b style="width:18px;text-align:right">${counts[i]}</b><span class="label" style="width:64px;text-align:right">${funnelSums[i]}</span></div>`).join('')}
    <span class="label">Конверсия лид → закрепление за 90 дней: 18% · средний цикл 11 дн.</span>
  </a>
  <section class="card" style="flex:1 1 300px">
    <span class="h2">Требуют внимания</span>
    ${silence.map((c) => { const col = c.lastTouchDays > 14 ? 'var(--r)' : 'var(--y)'; return `<a href="#/client?id=${c.id}" style="display:flex;flex-direction:column;gap:6px"><div class="row-between" style="font-size:13px"><span>${esc(c.name)}</span><b style="color:${col}">${c.lastTouchDays} дн.</b></div><div class="wd-prog"><span style="width:${Math.min(100, Math.round(c.lastTouchDays / 28 * 100))}%;background:${col}"></span></div></a>`; }).join('')}
    <div style="padding-top:10px;border-top:1px solid var(--ln);display:flex;flex-direction:column;gap:8px"><span class="label">Ближайшие сроки</span>${deadlines.slice(0, 3).map((d) => `<div style="display:flex;gap:10px;font-size:13px"><b style="width:44px;color:${d.color}">${d.date}</b><span>${esc(d.text)}</span></div>`).join('')}</div>
  </section>
</div>
</div>`;
  },

  mount(root) {
    let sel = null;
    const done = new Set();
    const total = tasks.filter((t) => !t.silence).length;
    root.addEventListener('click', (e) => {
      const m = e.target.closest('[data-m]');
      if (m) { const i = +m.dataset.m; sel = sel === i ? null : i; root.querySelector('[data-money]').innerHTML = moneyBars(sel); return; }
      const b = e.target.closest('[data-task]');
      if (!b) return;
      const id = b.dataset.task;
      done.has(id) ? done.delete(id) : done.add(id);
      b.classList.toggle('on', done.has(id));
      const tt = root.querySelector(`[data-tt="${id}"]`);
      tt.style.textDecoration = done.has(id) ? 'line-through' : 'none';
      tt.style.color = done.has(id) ? 'var(--mu)' : 'var(--tx)';
      root.querySelector('[data-done]').textContent = `${done.size} из ${total}`;
    });
  }
};
