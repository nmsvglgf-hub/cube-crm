// Точка входа: тема, Telegram, оболочка, маршрутизатор.
// Первым — датчик карты экранов: внутри карты он отключает заставку и анимации.
import './map-probe.js';
import { applyTheme, setUi, effectiveTheme } from './store.js';
import { initTelegram, haptic } from './telegram.js';
import { createShell } from './shell.js';
import { startRouter } from './router.js';
import { openTaskSheet } from './task-sheet.js';
import { detectSession, needsLogin, logout } from './session.js';

applyTheme();
initTelegram();

// Переключатель темы может стоять в любом модуле — обрабатываем один раз здесь.
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-toggle-theme]')) return;
  haptic('light');
  setUi({ theme: effectiveTheme() === 'light' ? 'dark' : 'light' });
});

// «Новая задача» тоже из любого места: data-new-task или data-new-task="<id клиента>"
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-new-task]');
  if (!b) return;
  e.preventDefault();
  haptic('light');
  openTaskSheet(b.dataset.newTask);
});

// Выход из любого места: data-logout
document.addEventListener('click', async (e) => {
  if (!e.target.closest('[data-logout]')) return;
  e.preventDefault();
  await logout();
  location.hash = '#/login';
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
detectSession().finally(() => startRouter(outlet, createShell(outlet), needsLogin));
