// Запуск ядра: node server/src/main.js  (переменные окружения — в env.js; PORT — порт, по умолчанию 8787)
import { fileURLToPath } from 'node:url';
import { openCore } from './env.js';
import { createApi } from './http.js';

// shortcut: письма и SMS пока выводятся в консоль; подключить SMTP и SMS-провайдера в РФ перед запуском
const notify = async ({ to, kind, text }) => console.log(`[${kind}] → ${to.email || '+' + to.phone}: ${text}`);

const core = openCore(notify);
const port = +process.env.PORT || 8787;
// fileURLToPath, а не .pathname: в пути проекта русские буквы, .pathname вернул бы %D0%9F…
const app = fileURLToPath(new URL('../../app/', import.meta.url));
createApi(core, { staticDir: app, secureCookie: process.env.NODE_ENV === 'production' })
  .listen(port, () => console.log(`cube CRM: http://localhost:${port} (интерфейс и API)`));
