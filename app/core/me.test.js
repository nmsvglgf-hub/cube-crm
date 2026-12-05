import test from 'node:test';
import assert from 'node:assert/strict';
import { squareCrop, photoProblem } from './me.js';

test('фото профиля: квадрат из середины кадра', () => {
  assert.deepEqual(squareCrop(4000, 3000), { sx: 500, sy: 0, s: 3000 });
  assert.deepEqual(squareCrop(1080, 1920), { sx: 0, sy: 420, s: 1080 });
  assert.deepEqual(squareCrop(500, 500), { sx: 0, sy: 0, s: 500 });
});

test('фото профиля: проверка файла', () => {
  assert.equal(photoProblem(null), 'Файл не выбран');
  assert.match(photoProblem({ type: 'application/pdf', size: 10 }), /картинка/);
  assert.match(photoProblem({ type: 'image/jpeg', size: 16 * 1024 * 1024 }), /15 МБ/);
  assert.equal(photoProblem({ type: 'image/heic', size: 3e6 }), '');
});

test('профиль: нормализация и проверка полей', async () => {
  const { normProfile, profileErrors } = await import('./me.js');
  const p = normProfile({ name: '  Анна ', tg: 'https://t.me/anna_realty', email: ' Anna@Mail.RU ' });
  assert.equal(p.name, 'Анна'); assert.equal(p.tg, 'anna_realty'); assert.equal(p.email, 'anna@mail.ru');
  assert.equal(normProfile({ tg: '@anna_realty' }).tg, 'anna_realty');
  assert.deepEqual(profileErrors(p), {});
  const e = profileErrors(normProfile({ phone: '123', tg: 'a', email: 'x@' }));
  assert.deepEqual(Object.keys(e).sort(), ['email', 'name', 'phone', 'tg']);
});

test('профиль: визитка и ссылки мессенджеров', async () => {
  const { cardText, contactLinks } = await import('./me.js');
  const p = { name: 'Анна', agency: '', phone: '8 916 000-11-22', tg: 'anna_realty', wa: '', max: '', email: '' };
  assert.equal(cardText(p), 'Анна\nТелефон: +79160001122\nTelegram: https://t.me/anna_realty\nWhatsApp: https://wa.me/79160001122');
  assert.deepEqual(contactLinks(p).map((l) => l[0]), ['Позвонить', 'Telegram', 'WhatsApp']);
});

test('профиль: касания за 30 дней без служебных записей', async () => {
  const { touches } = await import('./me.js');
  const today = new Date('2026-12-06T12:00');
  const ev = [{ type: 'msg', at: '2026-12-05T10:00' }, { type: 'stage', at: '2026-12-05T10:00' }, { type: 'calc', at: '2026-11-07T09:00' }, { type: 'msg', at: '2026-11-06T09:00' }];
  const tasks = [{ done: true, clientId: 'a', doneAt: '2026-12-01T10:00' }, { done: true, clientId: '', doneAt: '2026-12-01T10:00' }, { done: false, clientId: 'a', date: '2026-12-02' }];
  assert.equal(touches(ev, tasks, today), 3);
});
