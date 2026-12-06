// Ядро: аккаунты, вход, привязка Telegram, воронка.
// Работает с любой базой с интерфейсом node:sqlite (prepare/get/all/run); HTTP — отдельно, в http.js.
import { PLANS, TOOL_ACCESS, planAllows, canAddClient } from '../../app/core/plans.js';
import { SYNC_KEYS } from '../../app/core/cloud-logic.js';
import { readFileSync } from 'node:fs';
import { randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import { hashPassword, verifyPassword, generatePassword, generateCode, newToken, sha256, makeCipher, normalizeEmail, normalizePhone } from './crypto.js';

export const MAX_FAILED = 5;
export const LOCK_MS = 15 * 60 * 1000;
export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
export const CODE_MS = 10 * 60 * 1000;
export const RESEND_MS = 60 * 1000; // новый код на тот же логин — не чаще раза в минуту
export const PLATFORMS = ['avito', 'cian', 'yandex', 'domclick', 'telegram', 'whatsapp', 'max', 'vk', 'phone', 'calendar', 'email', 'mytax'];
export const DATA_KEYS = new Set(SYNC_KEYS); // разделы рабочей базы — тот же список, что синхронизирует приложение
export const DEFAULT_STAGES = ['Лид', 'Подбор', 'Расчёт', 'Показ', 'Закрепление'];

export class CoreError extends Error {
  constructor(code, status = 400) { super(code); this.code = code; this.status = status; }
}

// Фиктивный хеш: вход с несуществующим логином проверяется так же долго — по времени ответа нельзя узнать, есть ли аккаунт
const DUMMY_HASH = await hashPassword('dummy-password-for-timing');

export function createCore({ db, dataKey, notify, botToken = '', now = () => Date.now() }) {
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  // Этап «Бронь» переименован в «Закрепление» (2026-12-02) — у старых аккаунтов тоже
  db.exec("UPDATE stages SET name = 'Закрепление' WHERE name = 'Бронь'");
  const c = makeCipher(dataKey);
  const one = (sql, ...a) => db.prepare(sql).get(...a);
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);
  const activePlan = (userId) => one('SELECT plan FROM subscriptions WHERE user_id = ?', userId)?.plan || 'starter';
  const clientCount = (userId) => one('SELECT COUNT(*) AS count FROM clients WHERE user_id = ?', userId).count;
  const requireTool = (userId, tool) => {
    if (!planAllows(activePlan(userId), TOOL_ACCESS[tool])) throw new CoreError('plan_required', 403);
  };
  // Договор: название, номер, дата, статус + связи с клиентом и объектом, срок и заметка (шифруется целиком)
  const isDate = (v) => v === '' || (/^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v);
  const str = (v, max) => (v == null ? '' : typeof v === 'string' && v.length <= max ? v : null);
  const contractBody = ({ title, number, date, status, clientId, objectId, until, note, template, text } = {}) => {
    const b = { title: typeof title === 'string' ? title.trim() : '', number: str(number, 64), date: str(date, 10), status,
      clientId: str(clientId, 64), objectId: str(objectId, 64), until: str(until, 10), note: str(note, 500),
      template: str(template, 64), text: str(text, 40000) }; // text — заполненный документ из рыбы
    if (!b.title || b.title.length > 160 || !['Черновик', 'На подписании', 'Подписан'].includes(status) ||
        Object.values(b).includes(null) || !isDate(b.date) || !isDate(b.until)) throw new CoreError('invalid_contract');
    return b;
  };
  const transaction = (callback) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = callback();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };

  // Логин — почта или телефон; возвращает { kind, value } или null
  const parseLogin = (login) => {
    const email = normalizeEmail(login);
    if (email) return { kind: 'email', value: email };
    const phone = normalizePhone(login);
    return phone ? { kind: 'phone', value: phone } : null;
  };
  const findUser = (login) => {
    const l = parseLogin(login);
    return l ? one(`SELECT * FROM users WHERE ${l.kind}_idx = ?`, c.index(l.value)) : undefined;
  };
  const checkNewPassword = (p) => { if (typeof p !== 'string' || p.length < 8) throw new CoreError('weak_password'); };

  function startSession(userId) {
    const token = newToken();
    run('DELETE FROM sessions WHERE expires_at < ?', now()); // просроченные не копятся
    run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', sha256(token), userId, now() + SESSION_MS);
    return token;
  }

  return {
    cipher: c,

    // Регистрация по почте и/или телефону. Пароль генерирует система и отправляет один раз.
    async register({ email, phone }) {
      const e = email ? normalizeEmail(email) : null;
      const p = phone ? normalizePhone(phone) : null;
      if (email && !e) throw new CoreError('bad_email');
      if (phone && !p) throw new CoreError('bad_phone');
      if (!e && !p) throw new CoreError('login_required');
      if ((e && one('SELECT 1 FROM users WHERE email_idx = ?', c.index(e))) || (p && one('SELECT 1 FROM users WHERE phone_idx = ?', c.index(p)))) {
        throw new CoreError('exists', 409);
      }
      const password = generatePassword();
      const id = randomUUID(), passHash = await hashPassword(password);
      // Пользователь и его этапы — одной записью: без этапов аккаунт не сможет завести клиента
      transaction(() => {
        run('INSERT INTO users (id, email_idx, email_enc, phone_idx, phone_enc, pass_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          id, c.index(e), c.encrypt(e), c.index(p), c.encrypt(p), passHash, now());
        DEFAULT_STAGES.forEach((name, pos) => run('INSERT INTO stages (id, user_id, name, pos) VALUES (?, ?, ?, ?)', randomUUID(), id, name, pos));
      });
      await notify({ to: e ? { email: e } : { phone: p }, kind: 'password', text: `Ваш пароль для входа в cube CRM: ${password}` });
      return { userId: id };
    },

    async login({ login, password }) {
      const u = findUser(login);
      if (!u) { await verifyPassword(String(password || ''), DUMMY_HASH); throw new CoreError('bad_credentials', 401); }
      // Попытка занимается в базе до проверки пароля: параллельные запросы не читают один и тот же старый счётчик
      const lock = () => { run('UPDATE users SET failed = 0, locked_until = ? WHERE id = ?', now() + LOCK_MS, u.id); return new CoreError('locked', 429); };
      const attempt = one('UPDATE users SET failed = failed + 1 WHERE id = ? AND locked_until <= ? RETURNING failed', u.id, now());
      if (!attempt) throw new CoreError('locked', 429);
      if (attempt.failed > MAX_FAILED) throw lock();
      if (!(await verifyPassword(String(password || ''), u.pass_hash))) {
        if (attempt.failed >= MAX_FAILED) throw lock();
        throw new CoreError('bad_credentials', 401);
      }
      run('UPDATE users SET failed = 0, locked_until = 0 WHERE id = ?', u.id);
      return { token: startSession(u.id) };
    },

    // Пользователь по токену сессии; почта и телефон расшифровываются только для него самого
    me(token) {
      const s = token && one('SELECT * FROM sessions WHERE token_hash = ?', sha256(token));
      if (!s || s.expires_at < now()) throw new CoreError('unauthorized', 401);
      const u = one('SELECT * FROM users WHERE id = ?', s.user_id);
      return { id: u.id, email: c.decrypt(u.email_enc), phone: c.decrypt(u.phone_enc), telegramLinked: !!u.tg_idx, plan: activePlan(u.id) };
    },

    logout(token) { run('DELETE FROM sessions WHERE token_hash = ?', sha256(String(token))); },

    async changePassword(userId, oldPassword, newPassword) {
      checkNewPassword(newPassword);
      const u = one('SELECT * FROM users WHERE id = ?', userId);
      if (!(await verifyPassword(String(oldPassword || ''), u.pass_hash))) throw new CoreError('bad_credentials', 401);
      run('UPDATE users SET pass_hash = ? WHERE id = ?', await hashPassword(newPassword), userId);
      run('DELETE FROM sessions WHERE user_id = ?', userId);
      return { token: startSession(userId) };
    },

    // Восстановление: код на почту/телефон. Ответ одинаковый, есть пользователь или нет.
    async requestReset({ login }) {
      const u = findUser(login);
      if (!u) return { ok: true };
      run('DELETE FROM reset_codes WHERE expires_at < ?', now());
      const prev = one('SELECT expires_at FROM reset_codes WHERE user_id = ?', u.id);
      if (prev && prev.expires_at - CODE_MS > now() - RESEND_MS) return { ok: true }; // код только что ушёл
      const code = generateCode();
      // Попытки не обнуляются, пока прежний код действует: иначе «запросил код → 5 попыток» повторяется без конца
      run('INSERT INTO reset_codes (user_id, code_hash, expires_at, attempts) VALUES (?, ?, ?, 0) ON CONFLICT(user_id) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at',
        u.id, c.index('reset:' + code), now() + CODE_MS);
      const l = parseLogin(login);
      await notify({ to: { [l.kind]: l.value }, kind: 'reset', text: `Код для смены пароля cube CRM: ${code}. Действует 10 минут.` });
      return { ok: true };
    },

    async resetPassword({ login, code, newPassword }) {
      checkNewPassword(newPassword);
      const u = findUser(login);
      const r = u && one('SELECT * FROM reset_codes WHERE user_id = ?', u.id);
      if (!r || r.expires_at < now() || r.attempts >= 5) throw new CoreError('bad_code', 400);
      if (r.code_hash !== c.index('reset:' + String(code))) {
        run('UPDATE reset_codes SET attempts = attempts + 1 WHERE user_id = ?', u.id);
        throw new CoreError('bad_code', 400);
      }
      run('DELETE FROM reset_codes WHERE user_id = ?', u.id);
      run('UPDATE users SET pass_hash = ?, failed = 0, locked_until = 0 WHERE id = ?', await hashPassword(newPassword), u.id);
      run('DELETE FROM sessions WHERE user_id = ?', u.id);
      return { token: startSession(u.id) };
    },

    // Telegram не обязателен: привязать можно только из аккаунта и только подтвердив паролем
    async linkTelegram(userId, { password, initData }) {
      const u = one('SELECT * FROM users WHERE id = ?', userId);
      if (!(await verifyPassword(String(password || ''), u.pass_hash))) throw new CoreError('bad_credentials', 401);
      const tg = verifyInitData(initData, botToken, now());
      const idx = c.index('tg:' + tg.id);
      const other = one('SELECT id FROM users WHERE tg_idx = ?', idx);
      if (other && other.id !== userId) throw new CoreError('telegram_taken', 409);
      run('UPDATE users SET tg_idx = ? WHERE id = ?', idx, userId);
      return { ok: true };
    },

    unlinkTelegram(userId) { run('UPDATE users SET tg_idx = NULL WHERE id = ?', userId); return { ok: true }; },

    telegramLogin({ initData }) {
      const tg = verifyInitData(initData, botToken, now());
      const u = one('SELECT id FROM users WHERE tg_idx = ?', c.index('tg:' + tg.id));
      if (!u) throw new CoreError('telegram_not_linked', 403);
      return { token: startSession(u.id) };
    },

    requestPlan(userId, plan) {
      if (!Object.hasOwn(PLANS, plan)) throw new CoreError('invalid_plan');
      run('INSERT INTO subscriptions (user_id, requested_plan) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET requested_plan = excluded.requested_plan', userId, plan);
      return { plan: activePlan(userId), requestedPlan: plan };
    },

    contracts(userId) {
      requireTool(userId, 'contracts');
      return all('SELECT id, body_enc FROM contracts WHERE user_id = ? ORDER BY created_at DESC, rowid DESC', userId)
        .map((row) => ({ ...JSON.parse(c.decrypt(row.body_enc)), id: row.id }));
    },

    addContract(userId, body) {
      requireTool(userId, 'contracts');
      const id = randomUUID();
      run('INSERT INTO contracts (id, user_id, body_enc, created_at) VALUES (?, ?, ?, ?)', id, userId, c.encrypt(JSON.stringify(contractBody(body))), now());
      return { id };
    },

    updateContract(userId, id, body) {
      requireTool(userId, 'contracts');
      const r = run('UPDATE contracts SET body_enc = ? WHERE id = ? AND user_id = ?', c.encrypt(JSON.stringify(contractBody(body))), String(id), userId);
      if (!r.changes) throw new CoreError('not_found', 404);
      return { id };
    },

    // Рабочая база агента: разделы приложения (ключи хранилища браузера) целиком, зашифрованы.
    // shortcut: раздел перезаписывается целиком (последняя запись побеждает) — при работе с двух устройств одновременно правка одного может затереть другое; при команде — переходить на записи по одной.
    data(userId) {
      return Object.fromEntries(all('SELECT key, body_enc FROM user_data WHERE user_id = ?', userId).map((r) => [r.key, c.decrypt(r.body_enc)]));
    },

    saveData(userId, key, value) {
      if (!DATA_KEYS.has(key) || !(value === null || (typeof value === 'string' && value.length <= 1_500_000))) throw new CoreError('invalid_data');
      if (value === null) run('DELETE FROM user_data WHERE user_id = ? AND key = ?', userId, key);
      else run('INSERT INTO user_data (user_id, key, body_enc, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET body_enc = excluded.body_enc, updated_at = excluded.updated_at',
        userId, key, c.encrypt(value), now());
      return { ok: true };
    },

    // Шаблоны договоров: { id: { title, text, role, hidden } }
    templates(userId) {
      requireTool(userId, 'contracts');
      return Object.fromEntries(all('SELECT id, body_enc FROM contract_templates WHERE user_id = ?', userId).map((r) => [r.id, JSON.parse(c.decrypt(r.body_enc))]));
    },

    saveTemplate(userId, id, { title, text, role, hidden } = {}) {
      requireTool(userId, 'contracts');
      const b = { title: typeof title === 'string' ? title.trim() : '', text: str(text, 40000), role, hidden: hidden === true };
      if (!/^[\w-]{1,64}$/.test(String(id)) || !b.title || b.title.length > 120 || b.text === null ||
          !['buyer', 'seller', 'principal', 'tenant', 'landlord'].includes(role)) throw new CoreError('invalid_template');
      const exists = one('SELECT 1 AS x FROM contract_templates WHERE user_id = ? AND id = ?', userId, id);
      if (!exists && one('SELECT COUNT(*) AS n FROM contract_templates WHERE user_id = ?', userId).n >= 200) throw new CoreError('template_limit');
      run('INSERT INTO contract_templates (id, user_id, body_enc, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, id) DO UPDATE SET body_enc = excluded.body_enc, updated_at = excluded.updated_at',
        String(id), userId, c.encrypt(JSON.stringify(b)), now());
      return { id };
    },

    removeTemplate(userId, id) {
      requireTool(userId, 'contracts');
      run('DELETE FROM contract_templates WHERE user_id = ? AND id = ?', userId, String(id));
      return { ok: true };
    },

    removeContract(userId, id) {
      requireTool(userId, 'contracts');
      if (!run('DELETE FROM contracts WHERE id = ? AND user_id = ?', String(id), userId).changes) throw new CoreError('not_found', 404);
      return { ok: true };
    },

    // ---------- воронка ----------
    funnel(userId) {
      const stages = all('SELECT id, name, pos FROM stages WHERE user_id = ? ORDER BY pos', userId);
      const deals = all('SELECT d.id, d.stage_id, d.budget, d.params, d.updated_at, cl.id AS client_id, cl.name_enc, cl.source FROM deals d JOIN clients cl ON cl.id = d.client_id WHERE d.user_id = ? AND d.lost_reason IS NULL ORDER BY d.updated_at DESC', userId);
      return stages.map((s) => ({
        ...s,
        deals: deals.filter((d) => d.stage_id === s.id).map((d) => ({ id: d.id, clientId: d.client_id, name: c.decrypt(d.name_enc), source: d.source, budget: d.budget, params: JSON.parse(d.params), updatedAt: d.updated_at }))
      }));
    },

    // Новый клиент сразу попадает в воронку на первый этап. Повтор по телефону — та же карточка.
    createDeal(userId, { name, phone, source = 'manual', budget = null, params = {} }) {
      const n = String(name || '').trim();
      if (!n) throw new CoreError('name_required');
      const p = phone ? normalizePhone(phone) : null;
      if (phone && !p) throw new CoreError('bad_phone');
      return transaction(() => {
        const first = one('SELECT id FROM stages WHERE user_id = ? ORDER BY pos LIMIT 1', userId);
        let client = p && one('SELECT id FROM clients WHERE user_id = ? AND phone_idx = ?', userId, c.index(p));
        if (!client) {
          if (!canAddClient(activePlan(userId), clientCount(userId))) throw new CoreError('client_limit', 403);
          client = { id: randomUUID() };
          run('INSERT INTO clients (id, user_id, name_enc, phone_enc, phone_idx, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            client.id, userId, c.encrypt(n), c.encrypt(p), c.index(p), source, now());
        }
        const id = randomUUID();
        run('INSERT INTO deals (id, user_id, client_id, stage_id, budget, params, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          id, userId, client.id, first.id, budget, JSON.stringify(params), now());
        return { id, clientId: client.id };
      });
    },

    // ---------- подключения площадок и мессенджеров ----------
    // Ключи доступа хранятся только зашифрованными и наружу не отдаются — только статус.
    integrations(userId) {
      const rows = all('SELECT platform, status, updated_at FROM integrations WHERE user_id = ?', userId);
      return PLATFORMS.map((p) => rows.find((r) => r.platform === p) || { platform: p, status: 'off', updated_at: null });
    },

    setIntegration(userId, platform, creds) {
      if (!PLATFORMS.includes(platform)) throw new CoreError('bad_platform');
      const on = creds && typeof creds === 'object' && Object.values(creds).some((v) => String(v || '').trim());
      // shortcut: ключи сохраняются без проверки на площадке; когда будут тестовые аккаунты — проверять запросом к API
      run('INSERT INTO integrations (user_id, platform, creds_enc, status, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, platform) DO UPDATE SET creds_enc = excluded.creds_enc, status = excluded.status, updated_at = excluded.updated_at',
        userId, platform, on ? c.encrypt(JSON.stringify(creds)) : null, on ? 'on' : 'off', now());
      return { platform, status: on ? 'on' : 'off' };
    },

    moveDeal(userId, dealId, stageId) {
      // Сделка и этап должны принадлежать этому агенту — чужие данные не трогаем
      const ok = one('SELECT 1 FROM deals d JOIN stages s ON s.id = ? AND s.user_id = d.user_id WHERE d.id = ? AND d.user_id = ?', stageId, dealId, userId);
      if (!ok) throw new CoreError('not_found', 404);
      run('UPDATE deals SET stage_id = ?, updated_at = ? WHERE id = ?', stageId, now(), dealId);
      return { ok: true };
    }
  };
}

// Проверка данных Telegram Mini App (initData) по документации Telegram:
// secret = HMAC_SHA256(ключ "WebAppData", токен бота); hash = HMAC_SHA256(secret, строка проверки).
export function verifyInitData(initData, botToken, nowMs = Date.now(), maxAgeSec = 24 * 60 * 60) {
  if (!botToken) throw new CoreError('telegram_not_configured', 503);
  const q = new URLSearchParams(String(initData || ''));
  const hash = q.get('hash');
  if (!hash) throw new CoreError('bad_telegram_data', 401);
  q.delete('hash');
  const check = [...q.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = createHmac('sha256', secret).update(check).digest();
  const got = Buffer.from(hash, 'hex');
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) throw new CoreError('bad_telegram_data', 401);
  if (nowMs / 1000 - Number(q.get('auth_date')) > maxAgeSec) throw new CoreError('telegram_data_expired', 401);
  const user = JSON.parse(q.get('user') || 'null');
  if (!user?.id) throw new CoreError('bad_telegram_data', 401);
  return user;
}
