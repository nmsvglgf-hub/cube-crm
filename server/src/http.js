// HTTP API ядра поверх node:http. Все ответы — JSON. Сессия — cookie HttpOnly (или заголовок Authorization: Bearer для бота).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { CoreError } from './core.js';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };
const COOKIE = 'cube_session';

const MAX_BODY = 2 * 1024 * 1024; // раздел рабочей базы (клиенты, лента) — до 1,5 млн знаков

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (ch) => {
      size += ch.length;
      if (size > MAX_BODY) { reject(new CoreError('too_large', 413)); req.destroy(); return; }
      chunks.push(ch);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      let v;
      try { v = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return reject(new CoreError('bad_json')); }
      resolve(v && typeof v === 'object' ? v : {}); // null, число, строка — как пустое тело
    });
    req.on('error', reject);
  });
}

// staticDir — папка app/: сервер отдаёт интерфейс и API с одного адреса (cookie работает без CORS)
export function createApi(core, { staticDir = null, secureCookie = false } = {}) {
  const cookie = (req) => (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  const token = (req) => (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || cookie(req) || null;
  // Токен сессии кладём в cookie HttpOnly: скрипты страницы его не прочитают
  const setSession = (res, t, maxAgeSec) => res.setHeader('set-cookie', `${COOKIE}=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSec}${secureCookie ? '; Secure' : ''}`);
  const SESSION_ENDS = new Set(['/api/auth/login', '/api/auth/reset/confirm', '/api/auth/password', '/api/auth/telegram/login']);
  const user = (req) => core.me(token(req));

  // Запросы, которые шлют письмо или SMS: не больше LIMIT в час с одного адреса — иначе ими рассылают спам за наш счёт.
  // shortcut: счётчик в памяти одного процесса, адрес — от соединения; за прокси или при нескольких процессах — хранить в базе и брать адрес у прокси
  const LIMITED = new Set(['/api/auth/register', '/api/auth/reset/request']), LIMIT = 10, HOUR = 3600_000;
  const hits = new Map();
  const tooMany = (req, path) => {
    if (!LIMITED.has(path)) return false;
    const t = Date.now(), k = path + ' ' + req.socket.remoteAddress;
    if (hits.size > 10_000) for (const [key, list] of hits) if (t - list.at(-1) > HOUR) hits.delete(key);
    const list = (hits.get(k) || []).filter((x) => t - x < HOUR);
    list.push(t); hits.set(k, list);
    return list.length > LIMIT;
  };

  // [метод, путь (с :параметрами), обработчик(req, body, params)]
  const routes = [
    ['POST', '/api/auth/register', (req, b) => core.register(b)],
    ['POST', '/api/auth/login', (req, b) => core.login(b)],
    ['POST', '/api/auth/logout', (req) => (core.logout(token(req)), { ok: true })],
    ['POST', '/api/auth/reset/request', (req, b) => core.requestReset(b)],
    ['POST', '/api/auth/reset/confirm', (req, b) => core.resetPassword(b)],
    ['POST', '/api/auth/password', (req, b) => core.changePassword(user(req).id, b.oldPassword, b.newPassword)],
    ['POST', '/api/auth/telegram/link', (req, b) => core.linkTelegram(user(req).id, b)],
    ['POST', '/api/auth/telegram/unlink', (req) => core.unlinkTelegram(user(req).id)],
    ['POST', '/api/auth/telegram/login', (req, b) => core.telegramLogin(b)],
    ['GET', '/api/me', (req) => user(req)],
    ['PUT', '/api/subscription', (req, b) => core.requestPlan(user(req).id, b.plan)],
    ['GET', '/api/contracts', (req) => core.contracts(user(req).id)],
    ['POST', '/api/contracts', (req, b) => core.addContract(user(req).id, b)],
    ['PUT', '/api/contracts/:id', (req, b, p) => core.updateContract(user(req).id, p.id, b)],
    ['DELETE', '/api/contracts/:id', (req, b, p) => core.removeContract(user(req).id, p.id)],
    ['GET', '/api/data', (req) => core.data(user(req).id)],
    ['PUT', '/api/data/:key', (req, b, p) => core.saveData(user(req).id, p.key, b.value ?? null)],
    ['GET', '/api/contract-templates', (req) => core.templates(user(req).id)],
    ['PUT', '/api/contract-templates/:id', (req, b, p) => core.saveTemplate(user(req).id, p.id, b)],
    ['DELETE', '/api/contract-templates/:id', (req, b, p) => core.removeTemplate(user(req).id, p.id)],
    ['GET', '/api/funnel', (req) => core.funnel(user(req).id)],
    ['POST', '/api/deals', (req, b) => core.createDeal(user(req).id, b)],
    ['POST', '/api/deals/:id/stage', (req, b, p) => core.moveDeal(user(req).id, p.id, b.stageId)],
    ['GET', '/api/integrations', (req) => core.integrations(user(req).id)],
    ['PUT', '/api/integrations/:platform', (req, b, p) => core.setIntegration(user(req).id, p.platform, b.creds)]
  ].map(([method, path, fn]) => {
    const names = [];
    const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, n) => (names.push(n), '([^/]+)')) + '$');
    return { method, re, names, fn };
  });

  return createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      res.end(JSON.stringify(data));
    };
    try {
      const url = new URL(req.url, 'http://x');
      for (const r of routes) {
        const m = r.method === req.method && url.pathname.match(r.re);
        if (!m) continue;
        if (tooMany(req, url.pathname)) return send(429, { error: 'too_many' });
        const params = Object.fromEntries(r.names.map((n, i) => [n, decodeURIComponent(m[i + 1])]));
        const body = req.method === 'GET' ? {} : await readJson(req);
        const out = await r.fn(req, body, params);
        if (url.pathname === '/api/auth/logout') setSession(res, '', 0);
        if (SESSION_ENDS.has(url.pathname) && out?.token) { setSession(res, out.token, 30 * 24 * 3600); return send(200, { ok: true }); }
        return send(200, out);
      }
      if (staticDir && req.method === 'GET' && !url.pathname.startsWith('/api/')) {
        const rel = normalize(decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)).replace(/^([/\\])+/, '');
        if (rel.startsWith('..')) return send(404, { error: 'not_found' });
        const body = await readFile(join(staticDir, rel)).catch(() => null);
        if (!body) return send(404, { error: 'not_found' });
        res.writeHead(200, { 'content-type': TYPES[extname(rel)] || 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' }); // браузер сверяет файлы при каждой загрузке — правки видны сразу
        return res.end(body);
      }
      send(404, { error: 'not_found' });
    } catch (e) {
      if (e instanceof CoreError) return send(e.status, { error: e.code });
      if (e instanceof URIError) return send(404, { error: 'not_found' }); // испорченный %-код в адресе
      console.error(e);
      send(500, { error: 'server_error' });
    }
  });
}
