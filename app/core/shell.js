// Оболочка мобильного приложения: SVG-фильтры капель, нижняя панель, центральная капля и голосовой ввод.
import { icon } from './icons.js';
import { dragX, logo, themeToggle, CUBE_PATH } from './ui.js';
import { haptic } from './telegram.js';

const TABS = [
  { id: 'home', label: 'Главная', icon: icon('home'), href: '#/home' },
  { id: 'clients', label: 'Клиенты', icon: icon('users'), href: '#/clients' },
  null,
  { id: 'offers', label: 'Условия', icon: icon('building'), href: '#/offers' },
  { id: 'tools', label: 'Сервисы', icon: icon('tools'), href: '#/tools' }
];

const FILTERS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b"/><feColorMatrix in="b" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8" result="g"/><feComposite in="SourceGraphic" in2="g" operator="atop"/></filter>
<filter id="goo-sm"><feGaussianBlur in="SourceGraphic" stdDeviation="3" result="b"/><feColorMatrix in="b" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8" result="g"/><feComposite in="SourceGraphic" in2="g" operator="atop"/></filter>
</defs></svg>`;

const DROPS = [
  { icon: 'userPlus', label: 'Новый клиент', href: '#/client?new=1', x: -72, y: -64 },
  { icon: 'checklist', label: 'Новая задача', href: '#/day-plan', task: true, x: 0, y: -96 },
  { icon: 'calc', label: 'Новый расчёт', href: '#/calc', x: 72, y: -64 }
];

// Боковое меню планшета и десктопа: те же разделы, что в нижней панели, плюс веб-виды.
// match — какие модули подсвечивают пункт.
const SIDE = [
  { label: 'Главная', icon: 'home', href: '#/home', match: ['home', 'web-dash'] },
  { label: 'План дня', icon: 'checklist', href: '#/day-plan', match: ['day-plan'] },
  { label: 'Клиенты', icon: 'users', href: '#/clients', match: ['clients', 'client'] },
  { label: 'Воронка', icon: 'kanban', href: '#/kanban', match: ['kanban'] },
  { label: 'Сделки', icon: 'deal', href: '#/deals', match: ['deals'] },
  { label: 'Таблица', icon: 'table', href: '#/table', match: ['table'] },
  { label: 'Объекты', icon: 'flat', href: '#/objects', match: ['objects', 'object', 'object-new'] },
  { label: 'Условия', icon: 'building', href: '#/offers', match: ['offers'] },
  { label: 'Расчёт', icon: 'calc', href: '#/calc', match: ['calc'] },
  { label: 'Инструменты', icon: 'tools', href: '#/tools', match: ['tools'] }
];

function createSidebar() {
  const nav = document.createElement('nav');
  nav.className = 'sidebar tone-sec';
  nav.id = 'main-sidebar';
  nav.setAttribute('aria-label', 'Разделы');
  nav.innerHTML = `
<div class="side-brand">${logo(144)}<svg class="side-icon" viewBox="0 0 96 96" aria-hidden="true"><path d="${CUBE_PATH}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
${SIDE.map((s, i) => `${i === 0 ? '<div class="side-group">Работа</div>' : i === 7 ? '<div class="side-group">Инструменты</div>' : ''}<a class="side-link" href="${s.href}" data-side="${s.match.join(' ')}" aria-label="${s.label}" title="${s.label}">${icon(s.icon, 20)}<span>${s.label}</span></a>`).join('')}
<a class="side-link primary" href="#/client?new=1" title="Новый клиент">${icon('userPlus', 20)}<span>Новый клиент</span></a>
<a class="side-link" href="#/day-plan" data-new-task title="Новая задача">${icon('checklist', 20)}<span>Новая задача</span></a>
<div class="side-bottom"><a class="side-profile" href="#/profile" data-side-profile aria-label="Профиль" title="Профиль"><span class="avatar" style="width:36px;height:36px">Я</span><span>Мой профиль</span></a>${themeToggle()}</div>`;
  document.body.appendChild(nav);
  const toggle = document.createElement('button');
  toggle.className = 'side-toggle tone-sec';
  toggle.type = 'button';
  toggle.innerHTML = icon('menu', 22);
  toggle.setAttribute('aria-controls', nav.id);
  document.body.appendChild(toggle);

  // Положение меню сохраняется на этом компьютере между открытиями CRM.
  let collapsed = false;
  try { collapsed = localStorage.getItem('cube-sidebar-collapsed') === '1'; } catch {}
  const setCollapsed = (value) => {
    collapsed = value;
    document.body.classList.toggle('side-collapsed', value);
    // Свёрнутая панель остаётся доступной как рейка иконок.
    nav.inert = false;
    toggle.setAttribute('aria-expanded', String(!value));
    const label = value ? 'Открыть разделы' : 'Свернуть разделы';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    try { localStorage.setItem('cube-sidebar-collapsed', value ? '1' : '0'); } catch {}
  };
  toggle.addEventListener('click', () => setCollapsed(!collapsed));
  nav.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    setCollapsed(true);
    toggle.focus();
  });
  setCollapsed(collapsed);
  return (id) => nav.querySelectorAll('[data-side]').forEach((a) => {
    const active = a.dataset.side.split(' ').includes(id);
    a.classList.toggle('on', active);
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

export function createShell(root) {
  root.insertAdjacentHTML('beforebegin', FILTERS);
  const chrome = document.createElement('div');
  chrome.innerHTML = `
<nav class="tabbar tone-sec" aria-label="Разделы">
  <div class="goo" style="position:absolute;inset:0">
    <span class="blob2" data-tail style="position:absolute;top:18px;width:28px;height:28px;border-radius:50%;background:var(--s2)"></span>
    <span class="blob" data-head style="position:absolute;top:10px;width:44px;height:44px;border-radius:50%;background:var(--s2)"></span>
  </div>
  <div class="tabs">${TABS.map((t) => (t ? `<a class="tab" data-tab="${t.id}" href="${t.href}">${t.icon}${t.label}</a>` : '<span></span>')).join('')}</div>
</nav>
<div class="fab">
  <div class="goo" style="position:absolute;inset:0">
    ${DROPS.map(() => '<span class="drop" data-drop style="left:56px;top:118px;width:48px;height:48px"></span>').join('')}
    <span class="drop" data-main style="left:48px;top:110px;width:64px;height:64px"></span>
  </div>
  ${DROPS.map((d) => `<a class="drop-btn" href="${d.href}"${d.task ? ' data-new-task' : ''} aria-label="${d.label}" data-drop-btn style="position:absolute;left:56px;top:118px;width:48px;height:48px;display:flex;align-items:center;justify-content:center;color:var(--onink);opacity:0;pointer-events:none;transition:transform 420ms var(--spring),opacity var(--normal)">${icon(d.icon, 20)}</a>`).join('')}
  <button data-fab aria-label="Быстрый ввод: нажмите для меню, удерживайте для голоса" style="left:48px;top:110px;width:64px;height:64px;border-radius:50%;pointer-events:auto;touch-action:none">${icon('mic', 26)}</button>
</div>
<div class="sheet" data-sheet style="height:0"></div>`;
  document.body.appendChild(chrome);
  const setSide = createSidebar();

  const bar = chrome.querySelector('.tabbar');
  const head = chrome.querySelector('[data-head]');
  const tail = chrome.querySelector('[data-tail]');
  const tabW = () => bar.clientWidth / 5;
  let current = 0;

  const placeBlob = (x) => {
    head.style.left = Math.round(x - 22) + 'px';
    tail.style.left = Math.round(x - 14) + 'px';
  };
  const setIndex = (i) => {
    current = i;
    head.style.opacity = tail.style.opacity = i >= 0 ? '1' : '0';
    if (i >= 0) placeBlob(i * tabW() + tabW() / 2);
    chrome.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', TABS.indexOf(TABS.find((x) => x && x.id === t.dataset.tab)) === i));
  };

  dragX(bar, {
    onMove: (x) => { head.style.transform = 'scale(1.18,.86)'; placeBlob(Math.max(22, Math.min(bar.clientWidth - 22, x))); },
    onEnd: (x) => {
      head.style.transform = 'none';
      let i = Math.max(0, Math.min(4, Math.round((x - tabW() / 2) / tabW())));
      if (i === 2) i = x < bar.clientWidth / 2 ? 1 : 3;
      haptic('light');
      location.hash = TABS[i].href;
    }
  });

  // Центральная капля: короткое нажатие — меню, удержание — голос
  const fab = chrome.querySelector('[data-fab]');
  const drops = chrome.querySelectorAll('[data-drop]');
  const dropBtns = chrome.querySelectorAll('[data-drop-btn]');
  const main = chrome.querySelector('[data-main]');
  const sheet = chrome.querySelector('[data-sheet]');
  let open = false, timer = null, listening = false;

  const setMenu = (o) => {
    open = o;
    DROPS.forEach((d, k) => {
      const t = o ? `translate(${d.x}px,${d.y}px)` : 'none';
      drops[k].style.transform = t;
      dropBtns[k].style.transform = t;
      dropBtns[k].style.opacity = o ? 1 : 0;
      dropBtns[k].style.pointerEvents = o ? 'auto' : 'none';
      drops[k].style.transitionDelay = dropBtns[k].style.transitionDelay = (o ? k * 60 : 0) + 'ms';
    });
    fab.firstElementChild.style.transform = o ? 'rotate(90deg) scale(.9)' : 'none';
  };
  dropBtns.forEach((b) => b.addEventListener('click', () => setMenu(false)));

  // Шторка выезжает классом .open (transform); содержимое очищаем, когда она уже уехала
  const showSheet = (html, h) => {
    if (h) { sheet.innerHTML = html; sheet.style.height = h + 'px'; requestAnimationFrame(() => sheet.classList.add('open')); }
    else { sheet.classList.remove('open'); setTimeout(() => { if (!sheet.classList.contains('open')) sheet.innerHTML = ''; }, 220); }
  };
  fab.addEventListener('pointerdown', () => {
    timer = setTimeout(() => {
      timer = null; listening = true; setMenu(false); haptic('medium');
      main.style.transform = 'scale(1.25)';
      showSheet(`<div style="padding:20px;display:flex;flex-direction:column;align-items:center;gap:16px"><span class="label">Демонстрация голосового ввода · распознавание не подключено</span><div class="goo" style="display:flex;gap:8px;height:44px;align-items:center">${'<span class="wv"></span>'.repeat(5)}</div></div>`, 190);
    }, 380);
  });
  const release = () => {
    if (timer) { clearTimeout(timer); timer = null; haptic('light'); setMenu(!open); return; }
    if (!listening) return;
    listening = false; main.style.transform = 'none';
    // shortcut: распознавание голоса — заглушка; подключить STT на бэкенде (например, российский провайдер)
    showSheet(`<div style="padding:24px;display:flex;flex-direction:column;gap:16px"><b>Голосовой ввод пока недоступен</b><span class="label">Добавьте клиента или задачу вручную через меню быстрых действий.</span><button class="btn" data-close-sheet>Понятно</button></div>`, 220);
    sheet.querySelector('[data-close-sheet]').addEventListener('click', () => showSheet('', 0));
  };
  fab.addEventListener('pointerup', release);
  fab.addEventListener('pointerleave', release);

  addEventListener('resize', () => setIndex(current));

  return {
    setTab(id) {
      const i = TABS.findIndex((t) => t && t.id === id);
      setIndex(i);
    },
    setModule(id) { setSide(id); },
    setVisible(v) { chrome.style.display = v ? '' : 'none'; }
  };
}
