// Маршрутизатор по hash: #/имя-модуля?параметры. Каждый модуль живёт в своей папке modules/<имя>/.
import { modules } from '../modules/index.js';
import { accessRequirement, showPlans } from './subscription.js';
import { clientCount } from './data.js';
import { syncTouches } from './client-links.js';
import { esc, backLink } from './ui.js';

const loadedCss = new Set();
function ensureCss(href) {
  if (!href || loadedCss.has(href)) return;
  loadedCss.add(href);
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = href;
  document.head.appendChild(l);
}

// Главная разворачивается по ширине: на десктопе — веб-дашборд, на телефоне и планшете — мобильный.
const desktop = matchMedia('(min-width: 1024px)');
const ALIAS = { desktop: { home: 'web-dash' }, narrow: { 'web-dash': 'home' } };

// guard() → true, если нужен вход: тогда открывается только модуль с public: true
// Корень экрана (outlet) общий для всех модулей. Обработчики, которые модуль вешает на него в mount,
// снимаются при уходе с экрана — иначе после каждого захода нажатия срабатывали бы по нескольку раз.
function mountScreen(mod, outlet, params) {
  const added = [];
  outlet.addEventListener = function (type, fn, opts) { added.push([type, fn, opts]); return EventTarget.prototype.addEventListener.call(this, type, fn, opts); };
  let own;
  try { own = mod.mount?.(outlet, params); } finally { delete outlet.addEventListener; }
  return () => { own?.(); added.forEach(([type, fn, opts]) => outlet.removeEventListener(type, fn, opts)); };
}

export function startRouter(outlet, shell, guard = () => false) {
  let cleanup = null;
  let shown = null;
  // Метка принадлежит конкретной записи истории и переживает обновление страницы.
  const markEntry = (previous) => {
    history.replaceState({ ...history.state, cubePrevious: previous }, '');
  };
  if (!Object.hasOwn(history.state || {}, 'cubePrevious')) markEntry(null);
  const go = () => {
    const [raw, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
    const asked = modules[raw] ? raw : 'home';
    const path = ALIAS[desktop.matches ? 'desktop' : 'narrow'][asked] || asked;
    const mod = modules[path];
    if (!mod.public && guard()) { location.replace('#/login'); return; }
    const params = Object.fromEntries(new URLSearchParams(query));
    const key = path + '?' + query;
    if (key === shown) return;
    shown = key;
    cleanup?.();
    document.querySelectorAll('dialog[open]').forEach((d) => d.close()); // окно прежнего экрана не висит поверх нового
    syncTouches();
    ensureCss(mod.css);
    const locked = accessRequirement(path, params, clientCount());
    outlet.innerHTML = locked ? `<div class="screen">${backLink('#/tools')}<h1 class="h1">${esc(mod.title)}</h1>
      <section class="card"><p>${esc(locked.message)}</p><button class="btn primary" type="button" data-locked-plans>Выбрать тариф</button></section></div>`
      : mod.render(params);
    if (locked) {
      outlet.querySelector('[data-locked-plans]').onclick = () => showPlans(locked);
      showPlans(locked);
    }
    // Единый семантический заголовок; шаблоны модулей сохраняют свои классы.
    if (!outlet.querySelector('h1')) {
      const title = outlet.querySelector('.h1');
      const heading = document.createElement('h1');
      if (title) {
        [...title.attributes].forEach((a) => heading.setAttribute(a.name, a.value));
        heading.innerHTML = title.innerHTML;
        title.replaceWith(heading);
      } else {
        heading.className = 'sr-only';
        heading.textContent = mod.title;
        outlet.prepend(heading);
      }
    }
    const back = outlet.querySelector('[data-route-back]');
    if (back && history.state?.cubePrevious) back.hash = history.state.cubePrevious;
    // Каскад появления: номер блока --i (до 8), карточки в сетке .cols — следом за ним
    const scr = outlet.querySelector('.screen') || outlet.firstElementChild;
    scr?.classList.add('page-enter');
    [...(scr?.children || [])].forEach((el, i) => el.style.setProperty('--i', Math.min(i, 8)));
    scr?.querySelectorAll('.cols > *').forEach((el, i) => el.style.setProperty('--i', Math.min(i + 2, 10)));
    cleanup = locked ? null : mountScreen(mod, outlet, params);
    // chrome: false — у модуля своя нижняя панель действий, общую (телефон) прячем
    shell.setVisible(mod.chrome !== false);
    // bare: экран без меню (вход) — прячем и боковое меню, контент во всю ширину
    document.body.classList.toggle('bare', !!mod.bare);
    shell.setTab(mod.tab); // экран без вкладки снимает подсветку прежней
    shell.setModule(mod.id);
    document.title = 'cube CRM — ' + mod.title;
    window.scrollTo(0, 0);
  };
  addEventListener('hashchange', (event) => {
    if (event.newURL !== location.href) return;
    if (!Object.hasOwn(history.state || {}, 'cubePrevious')) {
      const previous = new URL(event.oldURL).hash || '#/home';
      markEntry(previous === '#/login' || location.hash === '#/login' ? null : previous);
    }
    go();
  });
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#/"]:not([data-route-back])');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || guard()) return;
    const [route, query] = link.hash.slice(2).split('?');
    const locked = accessRequirement(route, Object.fromEntries(new URLSearchParams(query)), clientCount());
    if (!locked) return;
    event.preventDefault();
    showPlans({ ...locked, onSelect() {
      if (!accessRequirement(route, Object.fromEntries(new URLSearchParams(query)), clientCount())) location.hash = link.hash;
    } });
  }, { capture: true });
  outlet.addEventListener('click', (event) => {
    const back = event.target.closest('a[data-route-back]');
    if (!back || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (history.state?.cubePrevious) {
      history.back();
      return;
    }
    // Прямой вход: открываем родительский раздел в той же записи истории.
    history.replaceState({ ...history.state, cubePrevious: null }, '', back.href);
    go();
  });
  // Перерисовать текущий экран (например, после создания задачи)
  addEventListener('cube:refresh', () => { shown = null; go(); });
  desktop.addEventListener('change', go);
  go();
}
