// Общие настройки интерфейса (тема и палитра) для всех модулей.
// shortcut: хранится в localStorage; когда появится бэкенд — читать/писать в профиль агента (theme_settings).
const KEY = 'axis-ui';
const subs = new Set();
let state = load();
// Миграция оформления не затрагивает остальные настройки и данные.
if (!['cube', 'graphite'].includes(state.palette)) {
  state.palette = 'cube';
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
}

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

export const PALETTES = [
  ['cube', 'Голубой cube'], ['graphite', 'Монохром']
];
const DEFAULT_PALETTE = 'cube';
const KNOWN = new Set(PALETTES.map(([id]) => id));
export const currentPalette = () => (KNOWN.has(state.palette) ? state.palette : DEFAULT_PALETTE);

export function getUi() { return state; }

export function setUi(patch) {
  state = { ...state, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  applyTheme();
  subs.forEach((f) => f(state));
}

export function onUi(fn) { subs.add(fn); return () => subs.delete(fn); }

export function effectiveTheme() {
  if (state.theme && state.theme !== 'tg') return state.theme;
  const tg = window.Telegram?.WebApp?.colorScheme;
  if (tg) return tg;
  return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function applyTheme() {
  const el = document.documentElement;
  el.classList.add('th');
  el.classList.toggle('light', effectiveTheme() === 'light');
  [...el.classList].filter((c) => c.startsWith('pal-')).forEach((c) => el.classList.remove(c));
  el.classList.add('pal-' + currentPalette());
}

window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  state = load();
  applyTheme();
  subs.forEach((f) => f(state));
});

// Системная тема обновляется без перезагрузки; явный выбор пользователя имеет приоритет.
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
  if (!state.theme || state.theme === 'tg') {
    applyTheme();
    subs.forEach((f) => f(state));
  }
});
