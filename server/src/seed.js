// Тестовый аккаунт для локальной разработки: node server/src/seed.js
// Логин и пароль — в server/seed.test.json. Повторный запуск снова выставляет этот пароль.
import { readFileSync } from 'node:fs';
import { openCore } from './env.js';

if (process.env.NODE_ENV === 'production') throw new Error('Тестовый аккаунт в продакшене не создаётся');

const { login, password } = JSON.parse(readFileSync(new URL('../seed.test.json', import.meta.url), 'utf8'));
let issued = null;
const core = openCore(async (m) => { if (m.kind === 'password') issued = m.text.split(': ').pop(); });

try {
  await core.register({ email: login });
  const { token } = await core.login({ login, password: issued });
  await core.changePassword(core.me(token).id, issued, password);
  console.log(`Тестовый аккаунт создан: ${login} (пароль — в server/seed.test.json)`);
} catch (e) {
  if (e.code !== 'exists') throw e;
  // Аккаунт уже есть: сбрасываем пароль на тестовый через код восстановления
  let code = null;
  const again = openCore(async (m) => { if (m.kind === 'reset') code = m.text.match(/\d{6}/)[0]; });
  await again.requestReset({ login });
  await again.resetPassword({ login, code, newPassword: password });
  console.log(`Тестовый аккаунт уже был, пароль выставлен заново: ${login}`);
}
