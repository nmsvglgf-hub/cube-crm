import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createCore, verifyInitData, MAX_FAILED, LOCK_MS } from '../src/core.js';
import { createApi } from '../src/http.js';
import { hashPassword, verifyPassword, makeCipher, normalizePhone, normalizeEmail } from '../src/crypto.js';

const BOT = '123456:TEST-bot-token';
const key = randomBytes(32).toString('base64');

function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  const sent = [];
  let t = 1_800_000_000_000;
  const core = createCore({ db, dataKey: key, botToken: BOT, notify: async (m) => sent.push(m), now: () => t });
  const passwordOf = () => sent.findLast((m) => m.kind === 'password').text.split(': ')[1];
  return { db, core, sent, passwordOf, tick: (ms) => (t += ms), now: () => t };
}

// Данные Telegram, подписанные так же, как это делает сам Telegram
function signedInitData(user, authDate) {
  const q = new URLSearchParams({ auth_date: String(authDate), user: JSON.stringify(user), query_id: 'AAA' });
  const check = [...q.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(BOT).digest();
  q.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
  return q.toString();
}

test('пароль хешируется, а не хранится', async () => {
  const h = await hashPassword('секрет-123');
  assert.ok(!h.includes('секрет'));
  assert.equal(await verifyPassword('секрет-123', h), true);
  assert.equal(await verifyPassword('секрет-124', h), false);
});

test('шифрование и слепой индекс', () => {
  const c = makeCipher(key);
  const blob = c.encrypt('+79161234567');
  assert.notEqual(blob, '+79161234567');
  assert.equal(c.decrypt(blob), '+79161234567');
  assert.notEqual(c.encrypt('x'), c.encrypt('x'), 'каждый раз новый вектор');
  assert.equal(c.index('a@b.ru'), c.index('a@b.ru'));
  assert.throws(() => c.decrypt(blob.slice(0, -4) + 'AAAA'), 'подмена шифротекста ловится');
});

test('нормализация логина', () => {
  assert.equal(normalizePhone('8 (916) 123-45-67'), '79161234567');
  assert.equal(normalizePhone('9161234567'), '79161234567');
  assert.equal(normalizePhone('12345'), null);
  assert.equal(normalizeEmail(' Agent@Mail.RU '), 'agent@mail.ru');
  assert.equal(normalizeEmail('нет-почты'), null);
});

test('регистрация: пароль генерируется и отправляется, почта и телефон в базе не видны', async () => {
  const { db, core, passwordOf } = setup();
  await core.register({ email: 'Agent@Mail.ru', phone: '+7 916 123-45-67' });
  const pass = passwordOf();
  assert.match(pass, /^[A-Za-z2-9]{12}$/);
  const raw = JSON.stringify(db.prepare('SELECT * FROM users').all());
  assert.ok(!raw.includes('agent@mail.ru') && !raw.includes('79161234567') && !raw.includes(pass));
  await assert.rejects(core.register({ email: 'agent@mail.ru' }), { code: 'exists' });
});

test('вход по почте и по телефону, сессия, выход', async () => {
  const { core, passwordOf } = setup();
  await core.register({ email: 'a@b.ru', phone: '89161234567' });
  const { token } = await core.login({ login: 'A@B.RU', password: passwordOf() });
  assert.equal(core.me(token).email, 'a@b.ru');
  assert.ok((await core.login({ login: '+7 916 123 45 67', password: passwordOf() })).token);
  core.logout(token);
  assert.throws(() => core.me(token), { code: 'unauthorized' });
});

test('5 неверных паролей — блокировка на 15 минут', async () => {
  const { core, passwordOf, tick } = setup();
  await core.register({ email: 'a@b.ru' });
  for (let i = 1; i < MAX_FAILED; i++) await assert.rejects(core.login({ login: 'a@b.ru', password: 'wrong' }), { code: 'bad_credentials' });
  await assert.rejects(core.login({ login: 'a@b.ru', password: 'wrong' }), { code: 'locked' });
  await assert.rejects(core.login({ login: 'a@b.ru', password: passwordOf() }), { code: 'locked' }, 'даже верный пароль не пускает');
  tick(LOCK_MS + 1);
  assert.ok((await core.login({ login: 'a@b.ru', password: passwordOf() })).token);
});

test('несуществующий логин — тот же ответ, что неверный пароль', async () => {
  const { core } = setup();
  await assert.rejects(core.login({ login: 'nobody@b.ru', password: 'x' }), { code: 'bad_credentials' });
});

test('смена пароля и восстановление по коду', async () => {
  const { core, sent, passwordOf } = setup();
  await core.register({ email: 'a@b.ru' });
  const { token } = await core.login({ login: 'a@b.ru', password: passwordOf() });
  await assert.rejects(core.changePassword(core.me(token).id, passwordOf(), 'short'), { code: 'weak_password' });
  await core.changePassword(core.me(token).id, passwordOf(), 'новый-пароль-1');
  assert.throws(() => core.me(token), { code: 'unauthorized' }, 'старые сессии закрываются');

  await core.requestReset({ login: 'a@b.ru' });
  const code = sent.at(-1).text.match(/\d{6}/)[0];
  await assert.rejects(core.resetPassword({ login: 'a@b.ru', code: '000000' === code ? '111111' : '000000', newPassword: 'ещё-пароль-2' }), { code: 'bad_code' });
  await core.resetPassword({ login: 'a@b.ru', code, newPassword: 'ещё-пароль-2' });
  assert.ok((await core.login({ login: 'a@b.ru', password: 'ещё-пароль-2' })).token);
  assert.deepEqual(await core.requestReset({ login: 'nobody@b.ru' }), { ok: true }, 'не выдаёт, есть ли аккаунт');
});

test('Telegram: подпись проверяется, привязка только с паролем, вход только после привязки', async () => {
  const { core, passwordOf, now } = setup();
  const init = signedInitData({ id: 42, first_name: 'Агент' }, Math.floor(now() / 1000));
  assert.equal(verifyInitData(init, BOT, now()).id, 42);
  const forged = new URLSearchParams(init); forged.set('user', JSON.stringify({ id: 666, first_name: 'Агент' }));
  assert.throws(() => verifyInitData(forged.toString(), BOT, now()), { code: 'bad_telegram_data' }, 'подменённый id');
  assert.throws(() => verifyInitData(init, BOT, now() + 2 * 86400_000), { code: 'telegram_data_expired' });

  await core.register({ email: 'a@b.ru' });
  const { token } = await core.login({ login: 'a@b.ru', password: passwordOf() });
  const id = core.me(token).id;
  assert.throws(() => core.telegramLogin({ initData: init }), { code: 'telegram_not_linked' });
  await assert.rejects(core.linkTelegram(id, { password: 'wrong', initData: init }), { code: 'bad_credentials' });
  await core.linkTelegram(id, { password: passwordOf(), initData: init });
  assert.equal(core.me(core.telegramLogin({ initData: init }).token).id, id);
});

test('воронка: новый клиент на первом этапе, повтор по телефону — та же карточка, чужое не трогаем', async () => {
  const { core, passwordOf } = setup();
  await core.register({ email: 'a@b.ru' });
  const me = core.me((await core.login({ login: 'a@b.ru', password: passwordOf() })).token).id;
  const d1 = core.createDeal(me, { name: 'Анна', phone: '89161234567', source: 'avito', budget: 14_500_000 });
  const d2 = core.createDeal(me, { name: 'Анна К.', phone: '+79161234567', source: 'cian' });
  assert.equal(d1.clientId, d2.clientId);
  const f = core.funnel(me);
  assert.equal(f[0].name, 'Лид');
  assert.equal(f[0].deals.length, 2);
  assert.equal(f[0].deals.find((d) => d.id === d1.id).name, 'Анна');
  core.moveDeal(me, d1.id, f[3].id);
  assert.equal(core.funnel(me)[3].deals[0].id, d1.id);

  await core.register({ email: 'other@b.ru' });
  const other = core.me((await core.login({ login: 'other@b.ru', password: passwordOf() })).token).id;
  assert.throws(() => core.moveDeal(other, d1.id, core.funnel(other)[1].id), { code: 'not_found' });
  assert.throws(() => core.moveDeal(me, d1.id, core.funnel(other)[1].id), { code: 'not_found' }, 'чужой этап');
});

test('интеграции: ключи хранятся зашифрованными и не отдаются наружу', async () => {
  const { db, core, passwordOf } = setup();
  await core.register({ email: 'a@b.ru' });
  const me = core.me((await core.login({ login: 'a@b.ru', password: passwordOf() })).token).id;
  core.setIntegration(me, 'avito', { clientId: 'id-1', clientSecret: 'SECRET-XYZ' });
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM integrations').all()).includes('SECRET-XYZ'));
  const list = core.integrations(me);
  assert.equal(list.find((i) => i.platform === 'avito').status, 'on');
  assert.ok(!JSON.stringify(list).includes('SECRET'));
  assert.throws(() => core.setIntegration(me, 'facebook', {}), { code: 'bad_platform' });
});

test('HTTP API: регистрация → вход → /api/me → воронка', async () => {
  const { core, passwordOf } = setup();
  const server = createApi(core).listen(0);
  const base = `http://localhost:${server.address().port}/api`;
  const call = (path, body, cookie) => fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body && JSON.stringify(body)
  }).then(async (r) => ({ status: r.status, data: await r.json(), setCookie: r.headers.get('set-cookie') }));
  try {
    assert.equal((await call('/auth/register', { email: 'a@b.ru' })).status, 200);
    assert.equal((await call('/auth/login', { login: 'a@b.ru', password: 'wrong' })).status, 401);
    const login = await call('/auth/login', { login: 'a@b.ru', password: passwordOf() });
    assert.deepEqual(login.data, { ok: true }, 'токен не отдаётся в теле ответа');
    assert.match(login.setCookie, /HttpOnly/);
    assert.match(login.setCookie, /SameSite=Strict/);
    const cookie = login.setCookie.split(';')[0];
    assert.equal((await call('/me', null, cookie)).data.email, 'a@b.ru');
    assert.equal((await call('/me')).status, 401);
    assert.equal((await call('/deals', { name: 'Игорь' }, cookie)).status, 200);
    assert.equal((await call('/funnel', null, cookie)).data[0].deals[0].name, 'Игорь');
    assert.match((await call('/auth/logout', {}, cookie)).setCookie, /Max-Age=0/);
    assert.equal((await call('/me', null, cookie)).status, 401, 'после выхода сессия закрыта');
  } finally { server.close(); }
});

test('сервер отдаёт интерфейс и не выпускает за пределы папки', async () => {
  const { core } = setup();
  const dir = fileURLToPath(new URL('../../app/', import.meta.url));
  const server = createApi(core, { staticDir: dir }).listen(0);
  const base = `http://localhost:${server.address().port}`;
  try {
    const r = await fetch(base + '/');
    assert.equal(r.status, 200);
    assert.match(await r.text(), /cube CRM/);
    assert.equal((await fetch(base + '/%2e%2e/server/src/core.js')).status, 404);
    assert.equal((await fetch(base + '/../../etc/passwd')).status, 404);
  } finally { server.close(); }
});

test('тариф ядра ограничивает число клиентов и доступ к договорам', async () => {
  const { db, core } = setup();
  const { userId } = await core.register({ email: 'plans@example.com' });
  assert.throws(() => core.requestPlan(userId, 'constructor'), { code: 'invalid_plan' });
  assert.deepEqual(core.requestPlan(userId, 'pro'), { plan: 'starter', requestedPlan: 'pro' });
  const first = core.createDeal(userId, { name: 'Клиент 1', phone: '+79990000001' });
  for (let i = 2; i <= 10; i++) core.createDeal(userId, { name: `Клиент ${i}` });
  assert.throws(() => core.createDeal(userId, { name: 'Клиент 11' }), { code: 'client_limit' });
  assert.equal(core.createDeal(userId, { name: 'Повтор', phone: '+79990000001' }).clientId, first.clientId);
  assert.throws(() => core.contracts(userId), { code: 'plan_required' });
  db.prepare("UPDATE subscriptions SET plan = 'comfort' WHERE user_id = ?").run(userId);
  assert.ok(core.createDeal(userId, { name: 'Клиент 11' }).clientId);
  assert.throws(() => core.contracts(userId), { code: 'plan_required' });
  db.prepare("UPDATE subscriptions SET plan = 'pro' WHERE user_id = ?").run(userId);
  assert.ok(core.createDeal(userId, { name: 'Клиент 12' }).clientId);
  const contract = { title: 'Договор № 1', number: '1', date: '2026-12-03', status: 'Черновик' };
  const { id } = core.addContract(userId, contract);
  assert.deepEqual(core.contracts(userId), [{ ...contract, id }]);
  assert.ok(!db.prepare('SELECT body_enc FROM contracts').get().body_enc.includes(contract.title));
});
