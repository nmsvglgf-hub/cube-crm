// Маршрутизатор по hash: #/имя-модуля?параметры. Каждый модуль живёт в своей папке modules/<имя>/.
import { modules } from '../modules/index.js';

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
export function startRouter(outlet, shell, guard = () => false) {
  let cleanup = null;
  let shown = null;
  const go = () => {
    const [raw, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
    const asked = modules[raw] ? raw : 'home';
    const path = ALIAS[desktop.matches ? 'desktop' : 'narrow'][asked] || asked;
    let mod = modules[path];
    if (!mod.public && guard()) { location.replace('#/login'); return; }
    const params = Object.fromEntries(new URLSearchParams(query));
    const key = path + '?' + query;
    if (key === shown) return;
    shown = key;
    cleanup?.();
    ensureCss(mod.css);
    outlet.innerHTML = mod.render(params);
    // Каскад появления: номер блока --i (до 8), карточки в сетке .cols — следом за ним
    const scr = outlet.firstElementChild;
    scr?.classList.add('page-enter');
    [...(scr?.children || [])].forEach((el, i) => el.style.setProperty('--i', Math.min(i, 8)));
    scr?.querySelectorAll('.cols > *').forEach((el, i) => el.style.setProperty('--i', Math.min(i + 2, 10)));
    cleanup = mod.mount?.(outlet, params) || null;
    // chrome: false — у модуля своя нижняя панель действий, общую (телефон) прячем
    shell.setVisible(mod.chrome !== false);
    // bare: экран без меню (вход) — прячем и боковое меню, контент во всю ширину
    document.body.classList.toggle('bare', !!mod.bare);
    if (mod.tab) shell.setTab(mod.tab);
    shell.setModule(mod.id);
    document.title = 'cube CRM — ' + mod.title;
    window.scrollTo(0, 0);
  };
  addEventListener('hashchange', go);
  // Перерисовать текущий экран (например, после создания задачи)
  addEventListener('cube:refresh', () => { shown = null; go(); });
  desktop.addEventListener('change', go);
  go();
}
