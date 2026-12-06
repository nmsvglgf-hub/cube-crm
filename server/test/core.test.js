import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createCore, verifyInitData, MAX_FAILED, LOCK_MS, CODE_MS, RESEND_MS } from '../src/core.js';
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
  const empty = { clientId: '', objectId: '', until: '', note: '', template: '', text: '' };
  assert.deepEqual(core.contracts(userId), [{ ...contract, ...empty, id }]);
  assert.ok(!db.prepare('SELECT body_enc FROM contracts').get().body_enc.includes(contract.title));
  // Изменение: связи, срок и статус; плохая дата и чужой договор — отказ
  const edited = { ...contract, status: 'Подписан', clientId: 'a', objectId: 'o1', until: '2026-12-20', note: 'Аванс 200 тыс.', template: 'advance', text: 'ДОГОВОР АВАНСА\n…' };
  core.updateContract(userId, id, edited);
  assert.deepEqual(core.contracts(userId), [{ ...edited, id }]);
  assert.throws(() => core.updateContract(userId, id, { ...edited, until: '2026-13-01' }), { code: 'invalid_contract' });
  const other = (await core.register({ email: 'other@example.com' })).userId;
  core.requestPlan(other, 'pro');
  db.prepare("UPDATE subscriptions SET plan = 'pro' WHERE user_id = ?").run(other);
  assert.throws(() => core.updateContract(other, id, edited), { code: 'not_found' });
  assert.throws(() => core.removeContract(other, id), { code: 'not_found' });
  assert.deepEqual(core.removeContract(userId, id), { ok: true });
  assert.deepEqual(core.contracts(userId), []);
  // Шаблоны: свой и правка стандартной, шифруются, чужому не видны; плохие — отказ
  core.saveTemplate(userId, 'own1', { title: 'Мой ДКП', text: 'Продавец [ФИО продавца]', role: 'seller' });
  core.saveTemplate(userId, 'advance', { title: 'Аванс', text: '', role: 'buyer', hidden: true });
  core.saveTemplate(userId, 'own1', { title: 'Мой ДКП v2', text: 'Продавец [ФИО продавца]', role: 'seller' });
  assert.deepEqual(core.templates(userId), { own1: { title: 'Мой ДКП v2', text: 'Продавец [ФИО продавца]', role: 'seller', hidden: false }, advance: { title: 'Аванс', text: '', role: 'buyer', hidden: true } });
  assert.ok(!db.prepare('SELECT body_enc FROM contract_templates').all().some((r) => r.body_enc.includes('Мой ДКП')));
  assert.deepEqual(core.templates(other), {});
  assert.throws(() => core.saveTemplate(userId, 'x', { title: '', text: 'a', role: 'buyer' }), { code: 'invalid_template' });
  assert.throws(() => core.saveTemplate(userId, '../x', { title: 'a', text: 'a', role: 'buyer' }), { code: 'invalid_template' });
  assert.throws(() => core.saveTemplate(userId, 'x', { title: 'a', text: 'a', role: 'boss' }), { code: 'invalid_template' });
  core.removeTemplate(userId, 'advance');
  assert.deepEqual(Object.keys(core.templates(userId)), ['own1']);
});

test('блокировку не обойти параллельными запросами', async () => {
  const { core, passwordOf } = setup();
  await core.register({ email: 'a@b.ru' });
  const guesses = Array.from({ length: 20 }, (_, i) => (i === 19 ? passwordOf() : 'wrong-' + i));
  const res = await Promise.allSettled(guesses.map((password) => core.login({ login: 'a@b.ru', password })));
  const checked = res.filter((r) => r.status === 'fulfilled' || r.reason.code === 'bad_credentials').length;
  assert.ok(checked < MAX_FAILED, `проверено паролей: ${checked}`);
  assert.equal(res.at(-1).reason?.code, 'locked', 'верный пароль 20-м — уже после блокировки');
});

test('код сброса: новый запрос не даёт новых попыток', async () => {
  const { core, sent, tick } = setup();
  await core.register({ email: 'a@b.ru' });
  const codes = () => sent.filter((m) => m.kind === 'reset').map((m) => m.text.match(/\d{6}/)[0]);
  await core.requestReset({ login: 'a@b.ru' });
  await core.requestReset({ login: 'a@b.ru' });
  assert.equal(codes().length, 1, 'повтор в ту же минуту — без нового письма');
  for (let i = 0; i < 5; i++) await assert.rejects(core.resetPassword({ login: 'a@b.ru', code: 'x' + i, newPassword: 'пароль-новый-1' }), { code: 'bad_code' });
  tick(RESEND_MS + 1);
  await core.requestReset({ login: 'a@b.ru' });
  await assert.rejects(core.resetPassword({ login: 'a@b.ru', code: codes().at(-1), newPassword: 'пароль-новый-1' }), { code: 'bad_code' }, 'попытки кончились — и верный код не принят');
  tick(CODE_MS + 1);
  await core.requestReset({ login: 'a@b.ru' });
  await core.resetPassword({ login: 'a@b.ru', code: codes().at(-1), newPassword: 'пароль-новый-1' });
});

test('HTTP: лимит писем с одного адреса, пустое и испорченное тело', async () => {
  const { core } = setup();
  const server = createApi(core).listen(0);
  const base = `http://localhost:${server.address().port}`;
  const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body }).then((r) => r.status);
  try {
    assert.equal(await post('/api/auth/login', 'null'), 401, 'null — как пустое тело, а не 500');
    assert.equal((await fetch(base + '/api/deals/%E0%A4%A/stage', { method: 'POST' })).status, 404);
    for (let i = 0; i < 10; i++) assert.equal(await post('/api/auth/reset/request', JSON.stringify({ login: `u${i}@b.ru` })), 200);
    assert.equal(await post('/api/auth/reset/request', JSON.stringify({ login: 'u@b.ru' })), 429);
    assert.equal(await post('/api/auth/register', JSON.stringify({ email: 'new@b.ru' })), 200, 'у регистрации свой счётчик');
  } finally { server.close(); }
});

test('регистрация: пользователь и этапы — одной записью', async () => {
  const { db, core } = setup();
  db.exec("CREATE TRIGGER no_stages BEFORE INSERT ON stages BEGIN SELECT RAISE(ABORT, 'сбой'); END");
  await assert.rejects(core.register({ email: 'a@b.ru' }));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 0);
});

test('рабочая база агента: разделы шифруются, у каждого свои, чужие ключи — отказ', async () => {
  const { db, core } = setup();
  const a = (await core.register({ email: 'data-a@example.com' })).userId;
  const b = (await core.register({ email: 'data-b@example.com' })).userId;
  const clients = JSON.stringify([{ id: 'x', name: 'Анна Тестова', phone: '+79990000000' }]);
  core.saveData(a, 'cube-local-clients-v1', clients);
  core.saveData(a, 'cube-tasks', '[]');
  core.saveData(a, 'cube-tasks', '[{"id":"t"}]');
  assert.deepEqual(core.data(a), { 'cube-local-clients-v1': clients, 'cube-tasks': '[{"id":"t"}]' });
  assert.deepEqual(core.data(b), {});
  assert.ok(!db.prepare('SELECT body_enc FROM user_data').all().some((r) => r.body_enc.includes('Анна')));
  assert.throws(() => core.saveData(a, 'axis-ui', '{}'), { code: 'invalid_data' });
  assert.throws(() => core.saveData(a, 'cube-tasks', 42), { code: 'invalid_data' });
  core.saveData(a, 'cube-tasks', null);
  assert.deepEqual(Object.keys(core.data(a)), ['cube-local-clients-v1']);
});
