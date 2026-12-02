// Датчик для карты экранов (app/map.html). Работает, только если приложение открыто внутри карты:
// карта даёт рамке имя вида «cube-map:node=<id>&open=task». Сообщает карте, где на экране каждый переход и куда он ведёт.
// Параметры в имени рамки, а не в адресе: Safari отбрасывает ?параметры у локальных файлов (file://).
import { openTaskSheet } from './task-sheet.js';

const q = new URLSearchParams(window.name.startsWith('cube-map:') ? window.name.slice(9) : '');
export const inMap = window.name.startsWith('cube-map:');

if (inMap) {
  try { sessionStorage.setItem('cube-intro-seen', '1'); } catch { /* заставку просто покажет */ }
  // На карте всё статично: без анимаций и переходов, иначе координаты «плывут»
  document.documentElement.classList.add('map-mode');
  const st = document.createElement('style');
  st.textContent = '.map-mode *,.map-mode *::before,.map-mode *::after{animation:none!important;transition:none!important}.map-mode .intro{display:none!important}';
  document.head.appendChild(st);

  const node = q.get('node') || '';
  const label = (el) => (el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText || '').trim().split('\n')[0].slice(0, 48) || el.getAttribute('href');
  const target = (el) => (el.hasAttribute('data-new-task') ? 'task' : el.getAttribute('href'));
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; };
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const LINKS = 'a[href^="#/"],a[href^="tel:"],[data-new-task]';

  const send = () => {
    const scope = document.querySelector('dialog.ts[open]') || document.getElementById('app');
    const links = [...scope.querySelectorAll(LINKS)].filter(visible).map((el) => ({ label: label(el), to: target(el), ...box(el) }));
    // Навигация оболочки (нижнее и боковое меню) — общая для всех экранов, отдельно
    const shell = [...document.querySelectorAll('.tabbar a, .drop-btn, .sidebar a')].map((el) => ({ label: label(el), to: target(el), place: el.closest('.sidebar') ? 'Боковое меню' : el.classList.contains('drop-btn') ? 'Капля «+»' : 'Нижнее меню' }));
    // Высота по содержимому, без min-height:100dvh и закреплённых панелей — иначе рамка росла бы бесконечно
    const flow = [...document.querySelectorAll('.screen > *')].filter((el) => getComputedStyle(el).position !== 'fixed');
    const dlg = document.querySelector('dialog.ts[open]');
    const h = Math.ceil(Math.max(dlg ? dlg.scrollHeight + 80 : 0, ...flow.map((el) => el.getBoundingClientRect().bottom + scrollY + 130)));
    parent.postMessage({ type: 'cube-map', node, route: location.hash, h, links, shell }, '*');
  };

  let t = null;
  const later = () => { clearTimeout(t); t = setTimeout(send, 250); };
  addEventListener('load', () => {
    if (q.get('open') === 'task') openTaskSheet(q.get('client') || '');
    new MutationObserver(later).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'hidden', 'class'] });
    later();
  });
  addEventListener('hashchange', later);
  addEventListener('resize', later);
  // Карта просит перемерить (кнопка «Обновить»)
  addEventListener('message', (e) => { if (e.data?.type === 'cube-map-ping') send(); });
}
