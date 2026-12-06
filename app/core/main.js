// Точка входа: тема, Telegram, оболочка, маршрутизатор.
// Первым — датчик карты экранов: внутри карты он отключает заставку и анимации.
import './map-probe.js';
import { applyTheme, setUi, effectiveTheme } from './store.js';
import { initTelegram, haptic } from './telegram.js';
import { phoneInput } from './ui.js';
// Своя воронка агента — до первой отрисовки экранов
import './funnel.js';
import { createShell } from './shell.js';
import { startRouter } from './router.js';
import { openTaskSheet } from './task-sheet.js';
import { openClientPeek } from './client-peek.js';
import { detectSession, needsLogin, logout } from './session.js';
import { cloudPull, cloudForget } from './cloud.js';

applyTheme();
initTelegram();

// Переключатель темы может стоять в любом модуле — обрабатываем один раз здесь.
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-toggle-theme]')) return;
  haptic('light');
  const next = () => setUi({ theme: effectiveTheme() === 'light' ? 'dark' : 'light' });
  // Новая тема расходится кругом от переключателя; без поддержки или при «меньше движения» — сразу
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return next();
  const html = document.documentElement;
  // Центр — середина переключателя (и при нажатии с клавиатуры), радиус — ровно до дальнего угла экрана
  const r = e.target.closest('[data-toggle-theme]').getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  html.style.setProperty('--vt-x', x + 'px');
  html.style.setProperty('--vt-y', y + 'px');
  html.style.setProperty('--vt-r', Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 'px');
  html.classList.add('vt-theme');
  document.startViewTransition(next).finished.finally(() => html.classList.remove('vt-theme'));
});

// Волна от точки нажатия на кнопках, пунктах меню и чипах
const RIPPLE = '.btn,.side-link,.tab,.ts-chip-btn,.icon-btn,.tools-shortcut,.drop-btn,.ts-list button,.kb-menu button';
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest(RIPPLE);
  if (!el || el.disabled) return;
  const r = el.getBoundingClientRect(), d = Math.hypot(r.width, r.height) * 2;
  const box = document.createElement('span');
  box.className = 'rpl';
  box.innerHTML = `<i style="width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px"></i>`;
  el.prepend(box);
  box.firstChild.addEventListener('animationend', () => box.remove());
}, { passive: true });

// «Новая задача» тоже из любого места: data-new-task или data-new-task="<id клиента>"
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-new-task]');
  if (!b) return;
  e.preventDefault();
  haptic('light');
  openTaskSheet(b.dataset.newTask);
});

// «＋ Добавить номер» в любой форме с phoneFields()
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-add-phone]');
  if (!b) return;
  const n = b.parentElement.querySelectorAll('[data-phone]').length;
  b.insertAdjacentHTML('beforebegin', phoneInput('', n));
  b.previousElementSibling.focus();
});

// Быстрая карточка клиента из любого места: data-peek="<id клиента>"
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-peek]');
  if (!b || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  e.stopPropagation();
  if (openClientPeek(b.dataset.peek)) haptic('light');
}, true);

// Выход из любого места: data-logout
document.addEventListener('click', async (e) => {
  if (!e.target.closest('[data-logout]')) return;
  e.preventDefault();
  if (!(await cloudForget())) { alert('Нет связи с сервером: последние изменения ещё не сохранены. Выйдите, когда появится интернет.'); return; }
  await logout();
  location.hash = '#/login';
  location.reload();
});

const outlet = document.getElementById('app');
outlet.setAttribute('role', 'main');
outlet.setAttribute('tabindex', '-1');
const skip = document.createElement('a');
skip.href = '#app';
skip.className = 'skip-link';
skip.textContent = 'К основному содержимому';
skip.addEventListener('click', (event) => { event.preventDefault(); outlet.focus(); });
document.body.prepend(skip);
// Сначала узнаём, есть ли сервер ядра и вошёл ли агент; без сервера — демо-режим
// Вошёл — база с сервера; если она отличается от браузерной, перезапуск (экраны читают её при загрузке)
detectSession()
  .then(() => cloudPull().catch(() => false))
  .then((changed) => { if (changed) location.reload(); else startRouter(outlet, createShell(outlet), needsLogin); }, () => startRouter(outlet, createShell(outlet), needsLogin));
