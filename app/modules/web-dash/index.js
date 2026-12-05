// Главная веб-версии: показатели, деньги, задачи, новости, воронка, внимание.
import { esc, toolsShortcut } from '../../core/ui.js';
import { clientFinance, rub } from '../../core/finance.js';
import { bellButton } from '../../core/notify.js';
import { clients, STAGES, news } from '../../core/data.js';
import { columnStats } from '../../core/funnel-logic.js';
import { listTasks, completeTask, reopenTask } from '../../core/tasks.js';
import { depositStage } from '../../core/funnel.js';
import { daySummary, deadlines, isoDay } from '../../core/metrics.js';

const DL_COLOR = { deal: 'var(--r)', back: 'var(--l2)', task: 'var(--y)' };
const dm = (iso) => new Date(iso + 'T00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
// Задачи веб-главной: просроченные и сегодняшние, сначала невыполненные по времени
function todayTasks() {
  const t0 = isoDay(new Date());
  return listTasks().filter((t) => t.date === t0 || (!t.done && t.date && t.date < t0))
    .sort((a, b) => a.done - b.done || `${a.date}${a.time || '99'}`.localeCompare(`${b.date}${b.time || '99'}`));
}
const taskRow = (t, t0) => `<div style="display:flex;align-items:center;gap:12px"><button class="chk${t.done ? ' on' : ''}" data-task="${t.id}" aria-pressed="${!!t.done}" aria-label="${t.done ? 'Вернуть в работу' : 'Отметить выполненной'}: ${esc(t.title)}"><i></i></button><b style="width:44px;font-size:12px;color:${!t.done && t.date < t0 ? 'var(--r)' : 'var(--mu)'}">${t.date < t0 ? dm(t.date) : t.time || '—'}</b><span style="flex:1;${t.done ? 'text-decoration:line-through;color:var(--mu)' : ''}">${esc(t.title)}</span></div>`;
function tasksBox() {
  const list = todayTasks(), t0 = isoDay(new Date());
  return `<div class="row-between"><span class="h2">Задачи на сегодня</span><span class="label">${list.filter((t) => t.done).length} из ${list.length}</span></div>
    ${list.map((t) => taskRow(t, t0)).join('') || '<span class="label">На сегодня задач нет</span>'}
    <a href="#/day-plan" style="font-size:13px;color:var(--link);font-weight:500">Весь план дня ›</a>`;
}

function moneyChart(finance, selected = 2) {
  const max = Math.max(1, ...finance.months.flatMap((m) => [m.received, m.expected]));
  const selectedMonth = finance.months[selected];
  return `<div class="wd-money-summary"><div><span class="label">Получено за период</span><strong>${rub(finance.received)}</strong></div><div><span class="label">Ожидается за период</span><strong class="wd-forecast-total">${rub(finance.expected)}</strong></div></div>
    <div class="wd-money-legend label"><span><i></i>Получено</span><span><i class="forecast"></i>Ожидается</span><span class="wd-money-range">${finance.months[0].title} — ${finance.months[5].title}</span></div>
    <div class="wd-money-plot">${finance.received + finance.expected ? '' : '<div class="wd-money-empty"><b>Здесь появится динамика комиссии</b><span>Добавьте сумму и дату выплаты в карточку клиента</span></div>'}<div class="wd-money-axis label"><span>${max === 1 ? '' : rub(max)}</span><span>${max === 1 ? '' : rub(max / 2)}</span><span>0 ₽</span></div><div class="wd-money-columns">${finance.months.map((m, i) => `<button class="wd-money-month ${i === selected ? 'selected' : ''}" data-m="${i}" aria-pressed="${i === selected}" aria-label="${m.title}: получено ${rub(m.received)}, ожидается ${rub(m.expected)}"><span class="wd-money-value">${m.received + m.expected ? rub(m.received + m.expected) : '—'}</span><span class="wd-money-pair"><span class="wd-money-bar" style="height:${Math.max(2, m.received / max * 100)}%;opacity:${m.received ? 1 : .15}"></span><span class="wd-money-bar forecast" style="height:${Math.max(2, m.expected / max * 100)}%;opacity:${m.expected ? 1 : .25}"></span></span><span class="wd-money-month-label">${m.label}${m.current ? '<i aria-label="Текущий месяц"></i>' : ''}</span></button>`).join('')}</div></div>
    <div class="wd-money-details" aria-live="polite"><div class="row-between"><b>${selectedMonth.title}</b><span class="label">${selectedMonth.entries.length ? 'Выплаты из карточек' : 'Выплат не указано'}</span></div>${selectedMonth.entries.map((e) => `<a href="#/client?id=${encodeURIComponent(e.clientId)}" class="wd-money-client"><span>${esc(e.name)}</span><span class="label">${e.kind === 'received' ? 'Получено' : 'Ожидается'}</span><b>${rub(e.value)} ›</b></a>`).join('') || '<span class="label">Укажите сумму и дату комиссии в карточке клиента — они появятся здесь.</span>'}</div>
    <div class="wd-money-footer"><span class="label">Средняя выплата <b>${finance.average ? rub(finance.average) : '—'}</b></span><a class="link" href="#/clients">${finance.missing ? `Заполнить данные · ${finance.missing}` : 'Карточки клиентов'} ›</a></div>`;
}

export default {
  id: 'web-dash', title: 'Главная (веб)', layout: 'web',
  css: new URL('./style.css', import.meta.url).href,

  render() {
    const finance = clientFinance(clients);
    const date = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    const open = clients.filter((c) => !c.outcome);
    const counts = STAGES.map((_, i) => open.filter((c) => c.stage === i).length);
    const silence = open.filter((c) => c.lastTouchDays >= 9).sort((a, b) => b.lastTouchDays - a.lastTouchDays);
    const all = listTasks(), day = daySummary(all), dl = deadlines(clients, all);
    const inDeal = open.filter((c) => c.stage >= depositStage()).length;
    return `<div class="screen web" style="gap:16px">
<header style="display:flex;flex-wrap:wrap;align-items:center;gap:12px 16px">
  <div style="display:flex;flex-direction:column;gap:2px;flex:1 1 320px"><span class="h1" style="font-size:28px">${date.charAt(0).toUpperCase() + date.slice(1)}</span><span class="label" style="font-size:14px">${day.total} дел на сегодня · ${day.overdue} просрочено · без касания 9+ дней: ${silence.length}</span></div>
  <a class="btn ghost" href="#/clients" style="display:inline-flex;align-items:center">Найти клиента</a><a class="btn primary" href="#/client?new=1" style="display:inline-flex;align-items:center">Добавить клиента</a>${bellButton()}
</header>

<div class="wd-kpi">
  <div class="card tone-sec"><span class="label">Комиссия в работе</span><strong style="font-size:30px;font-weight:600">${rub(finance.pipeline)}</strong><span class="label">${finance.missing ? `Неполные данные: ${finance.missing} карточек` : 'Остаток комиссии из карточек'}</span></div>
  <div class="card"><span class="label">В сделках · от аванса</span><strong style="font-size:30px;font-weight:600">${inDeal}</strong><div class="wd-prog"><span style="width:${open.length ? inDeal / open.length * 100 : 0}%"></span></div></div>
  <div class="card"><span class="label">Клиенты в работе</span><strong style="font-size:30px;font-weight:600">${open.length}</strong><div style="display:flex;gap:3px;height:6px">${counts.map((n, i) => `<span style="flex:${n};border-radius:var(--radius-sm);background:${i === STAGES.length - 1 ? 'var(--g)' : i >= STAGES.length / 2 ? 'var(--l2)' : 'var(--l1)'}"></span>`).join('')}</div></div>
  <div class="card"><span class="label">Без касания от 9 дней</span><strong style="font-size:30px;font-weight:600">${silence.length}</strong><span class="label">По ленте и выполненным задачам</span></div>
</div>

${toolsShortcut()}

<div class="wd-row">
  <section class="card wd-money" style="flex:2 1 560px">
    <div class="row-between"><div><div class="h2">Деньги</div><div class="label">Комиссия по вашим клиентам</div></div><span class="wd-money-badge">Из карточек</span></div>
    <div data-money>${moneyChart(finance)}</div>
  </section>
  <section class="card" style="flex:1 1 320px" data-tasks>${tasksBox()}</section>
</div>

<div class="wd-row">
  <section class="card" style="flex:1 1 380px">
    <div class="row-between"><span class="h2">Новости и условия</span><span class="label">Пример · рынок не подключён</span></div>
    ${news.map((n) => `<div style="display:flex;flex-direction:column;gap:4px;padding-bottom:12px;border-bottom:1px solid var(--ln)"><div style="display:flex;gap:8px;font-size:var(--fs-xs)"><span style="padding:2px 8px;border-radius:var(--radius);box-shadow:inset 0 0 0 1px var(--l2)">${n.tag}</span><span class="label">${n.date}</span></div><b style="font-weight:500">${esc(n.title)}</b>${n.match ? `<span style="font-size:12px;color:var(--link)">${esc(n.match)}</span>` : ''}</div>`).join('')}
  </section>
  <a class="card tap" href="#/kanban" style="flex:1 1 300px">
    <div class="row-between"><span class="h2">Воронка</span><span style="font-size:13px;color:var(--link);font-weight:500">Канбан ›</span></div>
    ${STAGES.map((s, i) => `<div style="display:flex;align-items:center;gap:10px"><span class="label" style="width:88px">${s}</span><div style="flex:1;height:22px;background:var(--bg);border-radius:var(--radius-sm);overflow:hidden"><span class="grow-x" style="--i:${i};display:block;height:100%;width:${Math.round(counts[i] / Math.max(...counts) * 100)}%;border-radius:var(--radius-sm);background:${i === STAGES.length - 1 ? 'var(--g)' : i >= STAGES.length / 2 ? 'var(--l2)' : 'var(--l1)'}"></span></div><b style="width:18px;text-align:right">${counts[i]}</b><span class="label" style="width:64px;text-align:right">${rub(columnStats(open.filter((c) => c.stage === i), i).value)}</span></div>`).join('')}
    <span class="label">Текущие этапы клиентов · суммы по указанным бюджетам</span>
  </a>
  <section class="card" style="flex:1 1 300px">
    <span class="h2">Требуют внимания</span>
    ${silence.length ? '' : '<span class="label">Все клиенты на связи</span>'}
    ${silence.map((c) => { const col = c.lastTouchDays > 14 ? 'var(--r)' : 'var(--y)'; return `<a href="#/client?id=${c.id}" style="display:flex;flex-direction:column;gap:6px"><div class="row-between" style="font-size:13px"><span>${esc(c.name)}</span><b style="color:${col}">${c.lastTouchDays} дн.</b></div><div class="wd-prog"><span style="width:${Math.min(100, Math.round(c.lastTouchDays / 28 * 100))}%;background:${col}"></span></div></a>`; }).join('')}
    <div style="padding-top:10px;border-top:1px solid var(--ln);display:flex;flex-direction:column;gap:8px"><span class="label">Ближайшие сроки</span>${dl.slice(0, 3).map((d) => `<a href="${d.clientId ? `#/client?id=${d.clientId}` : '#/day-plan'}" style="display:flex;gap:10px;font-size:13px"><b style="width:44px;color:${DL_COLOR[d.kind]}">${dm(d.date)}</b><span>${esc(d.text)}</span></a>`).join('') || '<span class="label">На 14 дней сроков нет</span>'}</div>
  </section>
</div>
</div>`;
  },

  mount(root) {
    const events = new AbortController();
    let sel = 2;
    root.addEventListener('click', (e) => {
      const m = e.target.closest('[data-m]');
      if (m) { sel = +m.dataset.m; root.querySelector('[data-money]').innerHTML = moneyChart(clientFinance(clients), sel); root.querySelector(`[data-m="${sel}"]`).focus({ preventScroll: true }); return; }
      const b = e.target.closest('[data-task]');
      if (!b) return;
      const id = b.dataset.task;
      b.getAttribute('aria-pressed') === 'true' ? reopenTask(id) : completeTask(id);
      const box = root.querySelector('[data-tasks]');
      box.innerHTML = tasksBox();
      box.querySelector(`[data-task="${id}"]`)?.focus({ preventScroll: true });
    }, { signal: events.signal });
    return () => events.abort();
  }
};
