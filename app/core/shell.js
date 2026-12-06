// Оболочка мобильного приложения: SVG-фильтры капель, нижняя панель, центральная кнопка с логотипом
// и всплывающие меню по долгому нажатию на вкладки и центральную кнопку.
import { icon } from './icons.js';
import { dragX, logo, themeToggle, cubeMark, dismissable, esc } from './ui.js';
import { haptic } from './telegram.js';
import { TABS, MENUS, DROPS, SIDE } from './nav.js';
import { meAvatar, myProfile } from './me.js';


const FILTERS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b"/><feColorMatrix in="b" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8" result="g"/><feComposite in="SourceGraphic" in2="g" operator="atop"/></filter>
<filter id="goo-sm"><feGaussianBlur in="SourceGraphic" stdDeviation="3" result="b"/><feColorMatrix in="b" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8" result="g"/><feComposite in="SourceGraphic" in2="g" operator="atop"/></filter>
</defs></svg>`;

const HOLD_MS = 420;



function createSidebar() {
  const nav = document.createElement('nav');
  nav.className = 'sidebar tone-sec';
  nav.id = 'main-sidebar';
  nav.setAttribute('aria-label', 'Разделы');
  nav.innerHTML = `
<div class="side-brand">${logo(144)}<a class="side-icon" href="#/home" aria-label="cube CRM — главная"><svg viewBox="0 0 96 96" aria-hidden="true">${cubeMark()}</svg></a></div>
${SIDE.map((s, i) => `${i === 0 ? '<div class="side-group">Работа</div>' : i === 7 ? '<div class="side-group">Инструменты</div>' : ''}<a class="side-link" href="${s.href}" data-side="${s.match.join(' ')}" aria-label="${s.label}" title="${s.label}">${icon(s.icon, 20)}<span>${s.label}</span></a>`).join('')}
<a class="side-link primary" href="#/client?new=1" title="Новый клиент">${icon('userPlus', 20)}<span>Новый клиент</span></a>
<a class="side-link" href="#/day-plan" data-new-task title="Новая задача">${icon('checklist', 20)}<span>Новая задача</span></a>
<div class="side-bottom"><a class="side-profile" href="#/profile" data-side-profile aria-label="Профиль" title="Профиль"><span class="avatar" data-me-av style="width:36px;height:36px">${meAvatar(36)}</span><span data-me-name>${esc(myProfile().name || 'Мой профиль')}</span></a>${themeToggle()}</div>`;
  document.body.appendChild(nav);
  // Новое фото профиля сразу видно в меню
  addEventListener('cube:me', () => {
    nav.querySelector('[data-me-av]').innerHTML = meAvatar(36);
    nav.querySelector('[data-me-name]').textContent = myProfile().name || 'Мой профиль';
  });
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
  // Подсветка выбранного пункта — одна «пилюля», переезжает к новому пункту с пружиной
  nav.querySelectorAll('.side-brand,.side-group,.side-link').forEach((el, i) => el.style.setProperty('--n', i));
  const pill = document.createElement('span');
  pill.className = 'side-pill';
  pill.setAttribute('aria-hidden', 'true');
  nav.prepend(pill);
  const placePill = () => {
    const a = nav.querySelector('[data-side].on');
    pill.style.opacity = a ? '1' : '0';
    if (!a) return;
    pill.style.translate = `${a.offsetLeft}px ${a.offsetTop}px`;
    pill.style.width = a.offsetWidth + 'px';
    pill.style.height = a.offsetHeight + 'px';
  };
  toggle.addEventListener('click', () => setTimeout(placePill, 280));
  addEventListener('resize', placePill);
  return (id) => {
    nav.querySelectorAll('[data-side]').forEach((a) => {
      const active = a.dataset.side.split(' ').includes(id);
      a.classList.toggle('on', active);
      if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    placePill();
  };
}

export function createShell(root) {
  root.insertAdjacentHTML('beforebegin', FILTERS);
  const chrome = document.createElement('div');
  chrome.innerHTML = `
<div class="tb-scrim" data-scrim hidden></div>
<nav class="tabbar tone-sec" aria-label="Разделы">
  <div class="goo" style="position:absolute;inset:0">
    <span class="blob2" data-tail style="position:absolute;top:18px;width:28px;height:28px;border-radius:50%;background:var(--s2)"></span>
    <span class="blob" data-head style="position:absolute;top:4px;width:56px;height:56px;border-radius:50%;background:var(--s2)"></span>
  </div>
  <div class="tabs">${TABS.map((t) => (t ? `<a class="tab" data-tab="${t.id}" href="${t.href}"${MENUS[t.id] ? ` data-menu="${t.id}" aria-haspopup="menu" aria-expanded="false"` : ''}>${icon(t.icon)}${t.label}</a>` : '<span></span>')).join('')}</div>
</nav>
<div class="fab">
  <div class="goo" style="position:absolute;inset:0">
    ${DROPS.map(() => '<span class="drop" data-drop style="left:56px;top:120px;width:48px;height:48px"></span>').join('')}
    <span class="drop" data-main style="left:46px;top:110px;width:68px;height:68px"></span>
  </div>
  ${DROPS.map((d) => `<a class="drop-btn" href="${d.href}"${d.task ? ' data-new-task' : ''} aria-label="${d.label}" data-drop-btn style="position:absolute;left:56px;top:120px;width:48px;height:48px;display:flex;align-items:center;justify-content:center;color:var(--onink);opacity:0;pointer-events:none;transition:transform 420ms var(--spring),opacity var(--normal)">${icon(d.icon, 20)}<span class="drop-label" aria-hidden="true">${d.label}</span></a>`).join('')}
  <button type="button" data-fab aria-label="Создать: нажмите — клиент, задача, расчёт; удерживайте — ещё разделы" aria-expanded="false" style="left:46px;top:110px;width:68px;height:68px;border-radius:50%;pointer-events:auto;touch-action:none"><svg class="fab-logo" viewBox="0 0 96 96" aria-hidden="true">${cubeMark('fab-face')}</svg></button>
</div>
<div class="tb-pop" data-pop role="menu" hidden></div>`;
  document.body.appendChild(chrome);
  const setSide = createSidebar();

  const bar = chrome.querySelector('.tabbar');
  const head = chrome.querySelector('[data-head]');
  const tail = chrome.querySelector('[data-tail]');
  const scrim = chrome.querySelector('[data-scrim]');
  const pop = chrome.querySelector('[data-pop]');
  const tabW = () => bar.clientWidth / 5;
  let current = 0;

  // Подсветка вкладки накрывает и значок, и подпись: ширина вкладки минус поля
  const placeBlob = (x) => {
    head.style.width = Math.round(tabW() - 12) + 'px';
    head.style.left = Math.round(x - (tabW() - 12) / 2) + 'px';
    tail.style.left = Math.round(x - 14) + 'px';
  };
  const setIndex = (i) => {
    current = i;
    head.style.opacity = tail.style.opacity = i >= 0 ? '1' : '0';
    if (i >= 0) placeBlob(i * tabW() + tabW() / 2);
    chrome.querySelectorAll('.tab').forEach((t) => {
      const on = TABS.findIndex((x) => x && x.id === t.dataset.tab) === i;
      t.classList.toggle('on', on);
      if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
  };

  // Затемнение под меню: появляется и уходит плавно, клик по нему закрывает меню (через dismissable)
  let scrimUsers = 0;
  const setScrim = (on) => {
    scrimUsers = Math.max(0, scrimUsers + (on ? 1 : -1));
    if (scrimUsers) { scrim.classList.remove('out'); scrim.hidden = false; return; }
    scrim.classList.add('out');
    setTimeout(() => { if (!scrimUsers) scrim.hidden = true; }, 160);
  };

  // ── Всплывающее меню над панелью ──
  let popKey = '', popOpener = null, offPop = () => {};
  const closePop = (focusBack = false) => {
    if (!popKey) return;
    offPop(); offPop = () => {};
    popOpener?.setAttribute('aria-expanded', 'false');
    if (focusBack) popOpener?.focus();
    popKey = ''; popOpener = null;
    pop.classList.add('out');
    setScrim(false);
    setTimeout(() => { if (!popKey) pop.hidden = true; }, 160);
  };
  const openPop = (key, opener) => {
    if (popKey === key) return;
    closePop(); setMenu(false);
    const m = MENUS[key];
    pop.setAttribute('aria-label', m.title);
    const here = location.hash.split('?')[0];
    pop.innerHTML = `<div class="tb-pop-title" aria-hidden="true">${m.title}</div>${m.items.map(([ic, label, sub, href, task], n) =>
      `<a class="tb-item${href === here ? ' on' : ''}" role="menuitem" href="${href}"${task ? ' data-new-task' : ''}${href === here ? ' aria-current="page"' : ''} style="--n:${n}"><span class="tb-ic">${icon(ic, 20)}</span><span class="tb-tx"><b>${label}</b><small>${sub}</small></span></a>`).join('')}`;
    // Окно над вызвавшей кнопкой, не выходит за края экрана; растёт из её центра
    const r = opener.getBoundingClientRect(), w = Math.min(300, innerWidth - 24), cx = r.left + r.width / 2;
    const left = Math.max(12, Math.min(innerWidth - w - 12, cx - w / 2));
    pop.style.left = left + 'px';
    pop.style.width = w + 'px';
    pop.style.setProperty('--ox', (cx - left) + 'px');
    pop.classList.remove('out');
    pop.hidden = false;
    // перезапуск анимации появления
    pop.style.animation = 'none'; void pop.offsetWidth; pop.style.animation = '';
    popKey = key; popOpener = opener;
    opener.setAttribute('aria-expanded', 'true');
    setScrim(true);
    haptic('medium');
    // Закрыли, пока фокус внутри (Esc, Tab) — фокус возвращается на вкладку
    offPop = dismissable(pop, () => { offPop = () => {}; closePop(pop.contains(document.activeElement)); });
    pop.querySelector('.tb-item')?.focus({ preventScroll: true });
  };
  pop.addEventListener('click', (e) => { if (e.target.closest('.tb-item')) closePop(); });
  pop.addEventListener('keydown', (e) => {
    const items = [...pop.querySelectorAll('.tb-item')], i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); }
    if (e.key === 'Tab') closePop();
  });

  // Долгое нажатие на вкладку: меню вместо перехода. Сдвиг пальца отменяет — это перетаскивание капли.
  let hold = null, swallowClick = false;
  const startHold = (el, key, e, onFire) => {
    clearTimeout(hold?.t);
    hold = { x: e.clientX, y: e.clientY, t: setTimeout(() => { hold = null; swallowClick = true; onFire(); }, HOLD_MS) };
  };
  const stopHold = () => { clearTimeout(hold?.t); hold = null; };
  // Новое нажатие сбрасывает «проглотить клик», оставшийся от прошлого удержания
  addEventListener('pointerdown', () => { swallowClick = false; }, true);
  addEventListener('pointermove', (e) => { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 8) stopHold(); }, { passive: true });
  addEventListener('pointerup', stopHold);
  addEventListener('pointercancel', stopHold);
  bar.querySelectorAll('[data-menu]').forEach((tab) => {
    tab.addEventListener('pointerdown', (e) => { if (e.button === 0) startHold(tab, tab.dataset.menu, e, () => openPop(tab.dataset.menu, tab)); });
    // Правая кнопка, клавиша меню, долгое нажатие на Android
    tab.addEventListener('contextmenu', (e) => { e.preventDefault(); stopHold(); openPop(tab.dataset.menu, tab); });
  });
  // Отпустили палец после долгого нажатия — переход по вкладке не нужен
  bar.addEventListener('click', (e) => { if (swallowClick) { swallowClick = false; e.preventDefault(); e.stopPropagation(); } }, true);

  dragX(bar, {
    onMove: (x) => { if (popKey) return; head.style.transform = 'scale(1.08,.92)'; placeBlob(Math.max(tabW() / 2, Math.min(bar.clientWidth - tabW() / 2, x))); },
    onEnd: (x) => {
      head.style.transform = 'none';
      if (popKey) return;
      let i = Math.max(0, Math.min(4, Math.round((x - tabW() / 2) / tabW())));
      if (i === 2) i = x < bar.clientWidth / 2 ? 1 : 3;
      haptic('light');
      location.hash = TABS[i].href;
    }
  });

  // ── Центральная кнопка: нажатие — три капли «создать», удержание — меню «Ещё» ──
  const fab = chrome.querySelector('[data-fab]');
  const drops = chrome.querySelectorAll('[data-drop]');
  const dropBtns = chrome.querySelectorAll('[data-drop-btn]');
  const fabBox = chrome.querySelector('.fab');
  let open = false, offMenu = () => {};

  function setMenu(o) {
    if (o === open) return;
    open = o;
    offMenu();
    offMenu = o ? dismissable(fabBox, () => { offMenu = () => {}; setMenu(false); }) : () => {};
    fab.setAttribute('aria-expanded', String(o));
    fab.classList.toggle('open', o);
    setScrim(o);
    DROPS.forEach((d, k) => {
      const t = o ? `translate(${d.x}px,${d.y}px)` : 'none';
      drops[k].style.transform = t;
      dropBtns[k].style.transform = t;
      dropBtns[k].style.opacity = o ? 1 : 0;
      dropBtns[k].style.pointerEvents = o ? 'auto' : 'none';
      drops[k].style.transitionDelay = dropBtns[k].style.transitionDelay = (o ? k * 60 : 0) + 'ms';
    });
  }
  dropBtns.forEach((b) => b.addEventListener('click', () => setMenu(false)));

  // Логотип на кнопке: сжимается при нажатии, «заряжается» при удержании, вспыхивает при открытии меню
  const burst = () => { fab.classList.remove('burst'); void fab.offsetWidth; fab.classList.add('burst'); };
  fab.addEventListener('animationend', (e) => { if (e.animationName === 'fab-burst') fab.classList.remove('burst'); });
  fab.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    fab.classList.add('press');
    startHold(fab, 'quick', e, () => { fab.classList.remove('press'); burst(); openPop('quick', fab); });
  });
  const unpress = () => fab.classList.remove('press');
  fab.addEventListener('pointerup', unpress);
  fab.addEventListener('pointerleave', unpress);
  fab.addEventListener('pointercancel', unpress);
  fab.addEventListener('contextmenu', (e) => { e.preventDefault(); stopHold(); unpress(); burst(); openPop('quick', fab); });
  // click — и от пальца, и от Enter/пробела с клавиатуры
  fab.addEventListener('click', (e) => {
    if (swallowClick) { swallowClick = false; return; }
    if (popKey) { closePop(); return; }
    haptic('light');
    setMenu(!open);
  });

  addEventListener('resize', () => setIndex(current));
  addEventListener('hashchange', () => { closePop(); setMenu(false); });

  return {
    setTab(id) {
      const i = TABS.findIndex((t) => t && t.id === id);
      setIndex(i);
    },
    setModule(id) { setSide(id); },
    setVisible(v) { chrome.style.display = v ? '' : 'none'; }
  };
}
