// Настройки: тема, палитра (общие для всего приложения), напоминания бота, материалы, аккаунт.
import { backLink, dragX } from '../../core/ui.js';
import { getUi, setUi, PALETTES, effectiveTheme, currentPalette } from '../../core/store.js';
import { haptic } from '../../core/telegram.js';

const THEMES = [['tg', 'Как в Telegram'], ['dark', 'Тёмная'], ['light', 'Светлая']];
const row = (label, value, last) => `<div class="set-row" style="${last ? '' : 'border-bottom:1px solid var(--ln)'}"><span style="flex:1">${label}</span><span class="label" style="font-size:14px">${value}</span></div>`;

export default {
  id: 'settings', title: 'Настройки', tab: 'profile', layout: 'mobile',
  css: new URL('./style.css', import.meta.url).href,

  render() {
    return `<div class="screen" style="gap:16px">
<div class="row-between">${backLink('#/profile')}<b style="font-weight:500">Настройки</b><span style="width:44px"></span></div>

<a class="card tap set-link" href="#/integrations" style="flex-direction:row;align-items:center;gap:12px"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><b style="font-weight:500">Интеграции</b><span class="label">Авито, Циан, Яндекс Недвижимость, Telegram, WhatsApp, MAX, почта</span></span><span class="label" style="font-size:18px">›</span></a>

<span class="label">Тема</span>
<div class="seg3" data-seg>
  <div class="goo-sm" style="position:absolute;inset:0"><span class="blob2 seg-tail" data-tail></span><span class="blob seg-head" data-head></span></div>
  <div class="seg-btns">${THEMES.map(([id, n]) => `<button data-theme="${id}">${n}</button>`).join('')}</div>
</div>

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

<span class="label">Напоминания бота</span>
<div class="card" style="padding:0;gap:0;overflow:hidden">
  ${row('Утренний план', '08:30 ›')}${row('Порог тишины', '14 дней ›')}
  <div class="set-row"><span style="flex:1">Вечерняя эскалация</span><button class="switch on" data-switch aria-pressed="true" aria-label="Вечерняя эскалация"><i></i></button></div>
</div>

<span class="label">Материалы для клиента</span>
<div class="card" style="padding:0;gap:0;overflow:hidden">${row('Брендирование PDF', 'логотип, цвета ›')}${row('Контакты в подписи', '›', true)}</div>

<span class="label">Аккаунт</span>
<div class="card" style="padding:0;gap:0;overflow:hidden">${row('Подписка', 'Pro, 990 ₽/мес ›')}${row('Пригласить коллегу', '<span style="color:var(--link)">+1 месяц Pro ›</span>')}${row('Экспорт данных', 'Excel, CSV ›')}<button class="set-row set-exit" data-logout>Выйти</button></div>
<span class="label" style="text-align:center;font-size:var(--fs-xs)">Клиентская база видна только вам · данные хранятся в РФ</span>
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
      const s = e.target.closest('[data-switch]');
      if (s) { const on = !s.classList.contains('on'); s.classList.toggle('on', on); s.setAttribute('aria-pressed', on); }
    });
    return dragX(seg, {
      onMove: (x) => place(x),
      onEnd: (x) => { const i = Math.max(0, Math.min(2, Math.floor(x / (seg.clientWidth / 3)))); setUi({ theme: THEMES[i][0] }); draw(); }
    });
  }
};
