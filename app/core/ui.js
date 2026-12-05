// Общие кусочки разметки, которые используют несколько модулей.
import { icon } from './icons.js';

// Переключатель темы. Положение капли задаёт CSS по классу .light, клик ловит main.js.
export const themeToggle = () => `
<button class="theme-toggle" data-toggle-theme aria-label="Переключить тему">
  <span class="goo-sm tt-goo"><span class="tt-tail"></span><span class="tt-knob"></span></span>
  <span class="tt-icon tt-moon">${icon('moon', 16)}</span>
  <span class="tt-icon tt-sun">${icon('sun', 16)}</span>
</button>`;

// Логотип cube CRM — однолинейный SVG из брендбука (docs/cube-crm-brandbook.json).
// Цвет = currentColor (чёрный в светлой теме, белый в тёмной). Регистр «cube CRM» не менять.
export const CUBE_PATH = 'M 48 8 L 84 28 L 84 68 L 48 88 L 12 68 L 12 28 L 48 8 L 48 48 L 84 28 L 48 48 L 12 28 L 48 48 L 48 88';
const GLYPHS = [
  // Буквы нарисованы дугами (вариант 1 «Чистая линия», 2026-12-02; генератор — design/logo/gen.py)
  [112, 'M 17.4 13.6 A 9 9 0 1 0 17.4 24.4'],
  [135.5, 'M 2 10 V 19.5 A 8 8 0 0 0 18 19.5 V 10 M 18 19.5 V 28'],
  [160, 'M 2 0 V 28 M 2 19 A 9 9 0 1 0 20 19 A 9 9 0 1 0 2 19'],
  [186.5, 'M 2 19 H 20 A 9 9 0 1 0 17.6 25.2'],
  [228.5, 'M 24.6 5 A 14 14 0 1 0 24.6 23'],
  [259, 'M 2 28 V 0 H 12.5 A 7.5 7.5 0 0 1 12.5 15 H 2 M 12.5 15 L 20 28'],
  [284.5, 'M 2 28 V 0 L 14 17 L 26 0 V 28']
];
export const logoSvg = (cls = '') => `<svg viewBox="0 0 319 96" role="img" aria-label="cube CRM" class="${cls}"><g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path class="cube-mark" d="${CUBE_PATH}" pathLength="1"/>${GLYPHS.map(([x, d], i) => `<path class="cube-glyph" style="--i:${i}" transform="translate(${x} 38)" d="${d}" pathLength="1"/>`).join('')}</g></svg>`;

// Брендбук: 180 px по умолчанию, не меньше 144 px.
export const logo = (width = 144) => `<a class="brand" href="#/home" aria-label="cube CRM — главная" style="width:${Math.max(144, width)}px">${logoSvg()}</a>`;

export const backLink = (href, label = 'Назад') =>
  `<a data-route-back href="${esc(href)}" aria-label="${esc(label)}" style="width:44px;height:44px;display:flex;align-items:center;color:var(--mu)">${icon('back')}</a>`;

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Перетаскивание капли по горизонтали: возвращает отписку.
// onMove(x) — координата в px внутри элемента, onEnd(x) — отпустили после реального перетаскивания.
export function dragX(el, { onMove, onEnd, threshold = 6 }) {
  let start = null;
  const down = (e) => { start = { x0: e.clientX, moved: false, id: e.pointerId }; };
  const move = (e) => {
    if (!start) return;
    if (!start.moved && Math.abs(e.clientX - start.x0) > threshold) {
      start.moved = true;
      try { el.setPointerCapture(start.id); } catch {}
      el.classList.add('dragging');
    }
    if (start.moved) onMove(e.clientX - el.getBoundingClientRect().left);
  };
  const up = (e) => {
    if (!start) return;
    const moved = start.moved; start = null;
    el.classList.remove('dragging');
    if (moved) onEnd(e.clientX - el.getBoundingClientRect().left);
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
}

// Единая большая кнопка инструментов на главной телефона и компьютера.
export const toolsShortcut = () => `<a class="tools-shortcut" href="#/tools" aria-label="Инструменты — открыть раздел"><span class="tools-shortcut-icon">${icon('tools', 28)}</span><span class="tools-shortcut-copy"><span class="tools-shortcut-title">Инструменты</span><span class="tools-shortcut-description">Расчёты, условия и работа с объектами</span></span>${icon('next', 24)}</a>`;
