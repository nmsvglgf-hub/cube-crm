// HTTP API ядра поверх node:http. Все ответы — JSON. Сессия — cookie HttpOnly (или заголовок Authorization: Bearer для бота).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { CoreError } from './core.js';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };
const COOKIE = 'cube_session';

const MAX_BODY = 64 * 1024;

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
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new CoreError('bad_json')); }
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
        res.writeHead(200, { 'content-type': TYPES[extname(rel)] || 'application/octet-stream', 'x-content-type-options': 'nosniff' });
        return res.end(body);
      }
      send(404, { error: 'not_found' });
    } catch (e) {
      if (e instanceof CoreError) return send(e.status, { error: e.code });
      console.error(e);
      send(500, { error: 'server_error' });
    }
  });
}
