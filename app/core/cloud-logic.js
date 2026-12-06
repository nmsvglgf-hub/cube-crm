// Синхронизация рабочей базы с сервером: что скачать, что отправить. Без DOM и сети — проверяется тестом.
export const SYNC_KEYS = ['cube-local-clients-v1', 'cube-objects', 'cube-tasks', 'cube-tasks-seeded', 'cube-client-events', 'cube-client-events-seeded',
  'cube-client-relations', 'cube-client-objects', 'cube-profile', 'cube-profile-photo', 'cube-promo-templates-v1', 'cube-integrations', 'cube-read'];

// server — { ключ: строка } с сервера; local — то же из браузера; owner — чья база в браузере; dirty — неотправленные ключи.
// Возвращает: upload — отправить на сервер, local — каким станет браузер (null — удалить), changed — браузер изменился.
export function planPull({ server, local, owner, userId, dirty = [] }) {
  const upload = {}, next = {};
  const firstSync = !owner && !Object.keys(server).length; // браузер с базой до синхронизации, на сервере пусто — переносим
  const mine = owner === userId;
  for (const k of SYNC_KEYS) {
    const l = local[k] ?? null, s = server[k] ?? null;
    if (firstSync || (mine && dirty.includes(k))) { if (l !== null) upload[k] = l; next[k] = l; }
    else next[k] = s; // сервер главный; чужая или ничейная база в браузере заменяется
  }
  const changed = SYNC_KEYS.some((k) => (local[k] ?? null) !== next[k]);
  return { upload, local: next, changed };
}
