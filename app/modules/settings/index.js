// Настройки: тема, палитра (общие для всего приложения), напоминания бота, материалы, аккаунт.
import { backLink, dragX } from '../../core/ui.js';
import { getUi, setUi, PALETTES, effectiveTheme, currentPalette } from '../../core/store.js';
import { haptic } from '../../core/telegram.js';
import { listTasks, rules } from '../../core/tasks.js';
import { RULES } from '../../core/task-logic.js';
import { downloadIcs } from '../../core/calendar.js';
import { STAGES } from '../../core/data.js';
import { GROUPS, isConnected } from '../../core/integrations.js';
import { icon } from '../../core/icons.js';

// Задачи, которые можно поставить в календарь: с датой, сегодня и позже.
const calTasks = () => { const d = new Date(); const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return listTasks().filter((t) => !t.done && t.date >= today); };

const THEMES = [['tg', 'Системная'], ['dark', 'Тёмная'], ['light', 'Светлая']];
const row = (label, value, last) => `<div class="set-row" style="${last ? '' : 'border-bottom:1px solid var(--ln)'}"><span style="flex:1">${label}</span><span class="label" style="font-size:14px">${value}</span></div>`;

export default {
  id: 'settings', title: 'Настройки', tab: 'profile', layout: 'mobile',
  css: new URL('./style.css', import.meta.url).href,

  render() {
    return `<div class="screen set-screen" style="gap:16px">
<div class="row-between">${backLink('#/profile')}<b style="font-weight:500">Настройки</b><span style="width:44px"></span></div>

<a class="card tap set-link" href="#/integrations" style="flex-direction:row;align-items:center;gap:12px"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b style="font-weight:500">Интеграции</b><span class="label">${(() => { const ids = GROUPS.flatMap(([, list]) => list), on = ids.filter(isConnected).length; return `Подключено ${on} из ${ids.length} · ${GROUPS.map(([g]) => g.toLowerCase()).join(', ')}`; })()}</span></span><span style="color:var(--mu)">${icon('next', 20)}</span></a>

<section class="set-sec">
<span class="label">Тема</span>
<div class="seg3" data-seg>
  <div class="goo-sm" style="position:absolute;inset:0"><span class="blob2 seg-tail" data-tail></span><span class="blob seg-head" data-head></span></div>
  <div class="seg-btns">${THEMES.map(([id, n]) => `<button data-theme="${id}">${n}</button>`).join('')}</div>
</div>
</section>

<section class="set-sec">
<span class="label">Акцент · меняет цвет главных действий и линий во всей системе</span>
<div class="pal-grid">${PALETTES.map(([id, n]) => `
<button class="pal-btn" data-pal="${id}" aria-label="${n}">
  <div class="th pal-${id} pal-card" data-pal-card>
    <div class="pal-top"><span class="dot" style="background:var(--ink)"></span><span style="flex:1;height:2px;background:var(--l2);border-radius:var(--radius-sm)"></span></div>
    <div style="display:flex;gap:4px"><span style="flex:2;height:2px;background:var(--l1)"></span><span style="flex:1;height:2px;background:var(--l2)"></span></div>
    <span class="pal-pill"></span>
  </div>
  <span>${n}</span>
</button>`).join('')}</div>
</section>

<section class="set-sec">
<span class="label">Календарь телефона · iPhone и Android</span>
<div class="card" style="padding:0;gap:0;overflow:hidden">
  <div class="set-row" style="border-bottom:1px solid var(--ln)"><span style="flex:1">Добавлять новую задачу в календарь</span><button class="switch${getUi().calendarAuto ? ' on' : ''}" data-cal-auto aria-pressed="${!!getUi().calendarAuto}" aria-label="Добавлять новую задачу в календарь"><i></i></button></div>
  <button class="set-row set-cal" data-cal-export${calTasks().length ? '' : ' disabled'}><span style="flex:1">Выгрузить задачи в календарь</span><span class="label" style="font-size:14px">${calTasks().length ? `${calTasks().length} с датой ›` : 'нет задач с датой'}</span></button>
</div>
<span class="label" style="font-size:var(--fs-xs)">Телефон откроет файл календаря: на iPhone нажмите «Добавить все», на Android выберите календарь. Напоминание придёт от календаря — за то время, что выбрано в задаче.</span>
</section>

<section class="set-sec">
<span class="label">Воронка</span>
<div class="card" style="padding:0;gap:0;overflow:hidden"><a class="set-row" href="#/funnel-setup"><span style="flex:1">Своя воронка</span><span class="label" style="font-size:14px">${STAGES.length} этапов ›</span></a></div>
</section>

<section class="set-sec">
<span class="label">Автозадачи · план дня ставит их сам</span>
<div class="card" style="padding:0;gap:0;overflow:hidden">
  ${RULES.map(([id, label], i) => `<div class="set-row"${i < RULES.length - 1 ? ' style="border-bottom:1px solid var(--ln)"' : ''}><span style="flex:1">${label}</span><button class="switch${rules()[id] ? ' on' : ''}" data-rule="${id}" aria-pressed="${rules()[id]}" aria-label="${label}"><i></i></button></div>`).join('')}
</div>
</section>

<section class="set-sec">
<span class="label">Напоминания бота · демонстрация</span>
<div class="card" style="padding:0;gap:0;overflow:hidden">
  ${row('Утренний план', '08:30 ›')}${row('Порог тишины', '14 дней ›')}
  <div class="set-row"><span style="flex:1">Вечерняя эскалация</span><button class="switch on" data-switch aria-pressed="true" aria-label="Вечерняя эскалация"><i></i></button></div>
</div>
</section>

<section class="set-sec">
<span class="label">Материалы для клиента · демонстрация</span>
<div class="card" style="padding:0;gap:0;overflow:hidden">${row('Брендирование PDF', 'логотип, цвета ›')}${row('Контакты в подписи', '›', true)}</div>
</section>

<section class="set-sec">
<span class="label">Аккаунт</span>
<div class="card" style="padding:0;gap:0;overflow:hidden">${row('Подписка', 'В профиле')}${row('Приглашения и экспорт', 'Скоро')}<button class="set-row set-exit" data-logout>Выйти</button></div>
</section>
<span class="label" style="text-align:center;font-size:var(--fs-xs)">Локальная версия · часть данных хранится в этом браузере</span>
</div>`;
  },

  mount(root) {
    const seg = root.querySelector('[data-seg]');
    const head = root.querySelector('[data-head]');
    const tail = root.querySelector('[data-tail]');
    const w = () => (seg.clientWidth - 8) / 3;
    const place = (x) => {
      head.style.width = Math.round(w()) + 'px';
      head.style.left = Math.round(Math.max(4, Math.min(seg.clientWidth - 4 - w(), x - w() / 2))) + 'px';
      tail.style.left = Math.round(Math.max(4, Math.min(seg.clientWidth - 64, x - 30))) + 'px';
    };
    const draw = () => {
      const ui = getUi();
      const idx = THEMES.findIndex(([id]) => id === (ui.theme || 'tg'));
      place(4 + idx * w() + w() / 2);
      root.querySelectorAll('[data-theme]').forEach((b, i) => b.classList.toggle('on', i === idx));
      const light = effectiveTheme() === 'light';
      root.querySelectorAll('[data-pal]').forEach((b) => {
        b.classList.toggle('on', b.dataset.pal === currentPalette());
        b.querySelector('[data-pal-card]').classList.toggle('light', light);
      });
    };
    draw();
    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-theme]');
      if (t) { haptic('light'); setUi({ theme: t.dataset.theme }); draw(); return; }
      const p = e.target.closest('[data-pal]');
      if (p) { haptic('light'); setUi({ palette: p.dataset.pal }); draw(); return; }
      const r = e.target.closest('[data-rule]');
      if (r) { const on = !rules()[r.dataset.rule]; setUi({ taskRules: { ...rules(), [r.dataset.rule]: on } }); r.classList.toggle('on', on); r.setAttribute('aria-pressed', on); haptic('light'); return; }
      const c = e.target.closest('[data-cal-auto]');
      if (c) { const on = !getUi().calendarAuto; setUi({ calendarAuto: on }); c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); haptic('light'); return; }
      if (e.target.closest('[data-cal-export]')) { haptic('light'); downloadIcs(calTasks()); return; }
      const s = e.target.closest('[data-switch]');
      if (s) { const on = !s.classList.contains('on'); s.classList.toggle('on', on); s.setAttribute('aria-pressed', on); }
    });
    return dragX(seg, {
      onMove: (x) => place(x),
      onEnd: (x) => { const i = Math.max(0, Math.min(2, Math.floor(x / (seg.clientWidth / 3)))); setUi({ theme: THEMES[i][0] }); draw(); }
    });
  }
};
