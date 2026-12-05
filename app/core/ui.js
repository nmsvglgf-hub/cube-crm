// Общие кусочки разметки, которые используют несколько модулей.
import { icon } from './icons.js';

// Переключатель темы. Положение капли задаёт CSS по классу .light, клик ловит main.js.
export const themeToggle = () => `
<button class="theme-toggle" data-toggle-theme aria-label="Переключить тему">
  <span class="goo-sm tt-goo"><span class="tt-tail"></span><span class="tt-knob"></span></span>
  <span class="tt-icon tt-moon">${icon('moon', 16)}</span>
  <span class="tt-icon tt-sun">${icon('sun', 16)}</span>
</button>`;

// Логотип cube CRM, вариант «Грани» (дизайн v3, 06.12.2026): куб из трёх граней разной плотности + надпись Inter.
// Цвет = currentColor (чёрный в светлой теме, белый в тёмной). Регистр «cube CRM» не менять.
// Файлы assets/logo.svg, icon.svg, loader.svg, login-intro.svg собирает tools/logo.mjs из этих констант.
export const CUBE_FACES = [
  ['M48 12 L75.7 28 L48 44 L20.3 28Z', 1],
  ['M79.2 34 L79.2 66 L51.5 82 L51.5 50Z', 0.62],
  ['M16.8 34 L44.5 50 L44.5 82 L16.8 66Z', 0.36]
];
// Скругление углов граней — обводка тем же цветом
export const cubeMark = (cls = 'cube-face') => CUBE_FACES.map(([d, o], i) =>
  `<path class="${cls}" style="--i:${i}" d="${d}" fill="currentColor" stroke="currentColor" stroke-width="7" stroke-linejoin="round" opacity="${o}"/>`).join('');
// shortcut: надпись — живой текст Inter (шрифт есть в приложении); вне приложения без Inter берётся системный шрифт. Перевести в контуры, когда появится fontTools.
export const logoSvg = (cls = '') => `<svg viewBox="0 0 336 96" role="img" aria-label="cube CRM" class="${cls}"><g class="cube-mark">${cubeMark()}</g><g class="cube-word" fill="currentColor" font-family="Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif" font-size="44" letter-spacing="-1.3"><text x="112" y="64" font-weight="700">cube</text><text x="226" y="64" font-weight="500" opacity=".55">CRM</text></g></svg>`;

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

// Любое всплывающее (список, меню, подсказка) закрывается тремя путями: Esc, нажатие мимо, уход фокуса.
// inside — область, нажатие в которой окно не закрывает (обычно поле + само окно). Возвращает отписку.
export function dismissable(inside, close) {
  let off = () => {};
  const done = () => { off(); close(); };
  const onDown = (e) => { if (!inside.contains(e.target)) done(); };
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); } }; // Esc закрывает окно, а не весь диалог под ним
  const onFocus = (e) => { if (e.relatedTarget && !inside.contains(e.relatedTarget)) done(); };
  document.addEventListener('pointerdown', onDown, true);
  document.addEventListener('keydown', onKey, true);
  inside.addEventListener('focusout', onFocus);
  off = () => {
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('keydown', onKey, true);
    inside.removeEventListener('focusout', onFocus);
  };
  return off;
}

// Телефоны в любой форме: первое поле, «＋ Добавить номер» добавляет ещё одно (обработчик — в main.js).
export const phoneInput = (v = '', i = 0) => `<input class="input" data-phone type="tel" inputmode="tel" autocomplete="tel" value="${esc(v)}" placeholder="+7 900 000-00-00" aria-label="${i ? `Телефон ${i + 1}` : 'Телефон'}">`;
export const phoneFields = (list = []) => `<div class="phones" data-phones>${(list.length ? list : ['']).map((p, i) => phoneInput(p, i)).join('')}<button type="button" class="btn ghost phones-add" data-add-phone>＋ Добавить номер</button></div>`;
export const readPhones = (box) => [...(box?.querySelectorAll('[data-phone]') || [])].map((i) => i.value.trim()).filter(Boolean);
