// Сессия и связь с ядром (server/). Два режима:
//   server — приложение открыто с сервера ядра: настоящий вход, без входа экраны закрыты;
//   demo   — файл открыт с диска или сервера нет: демо-данные, вход не требуется.
// Токен сессии живёт в cookie HttpOnly — скрипты страницы его не видят.

let mode = 'demo';
let user = null;

export const apiMode = () => mode;
export const currentUser = () => user;
export const needsLogin = () => mode === 'server' && !user;

export async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'content-type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'http_' + r.status), { code: data.error || 'http_' + r.status, status: r.status });
  return data;
}

// Определить режим при запуске
export async function detectSession() {
  if (location.protocol === 'file:') return mode;
  try {
    const r = await fetch('/api/me', { credentials: 'same-origin' });
    if (r.status === 401) { mode = 'server'; user = null; }
    else if (r.ok && (r.headers.get('content-type') || '').includes('json')) { mode = 'server'; user = await r.json(); }
  } catch { /* сервера нет — демо */ }
  return mode;
}

export async function refreshUser() {
  user = mode === 'server' ? await api('/api/me').catch(() => null) : null;
  return user;
}

export async function logout() {
  if (mode === 'server') await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
  user = null;
}
