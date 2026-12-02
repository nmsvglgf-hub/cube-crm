// Общее для сервера и служебных команд: база, ключ шифрования, ядро.
// Переменные окружения:
//   CUBE_DATA_KEY  — главный ключ шифрования, 32 байта в base64 (обязателен в продакшене)
//   CUBE_DB        — путь к файлу базы (по умолчанию server/.data/cube.db)
//   CUBE_BOT_TOKEN — токен Telegram-бота (для входа и привязки Telegram)
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createCore } from './core.js';

export function openCore(notify) {
  const dataDir = new URL('../.data/', import.meta.url);
  mkdirSync(dataDir, { recursive: true });

  let dataKey = process.env.CUBE_DATA_KEY;
  if (!dataKey) {
    if (process.env.NODE_ENV === 'production') throw new Error('Нужен CUBE_DATA_KEY');
    // Для разработки ключ создаётся один раз и лежит рядом с базой. В продакшене — только из хранилища секретов.
    const keyFile = new URL('dev.key', dataDir);
    if (!existsSync(keyFile)) writeFileSync(keyFile, randomBytes(32).toString('base64'), { mode: 0o600 });
    dataKey = readFileSync(keyFile, 'utf8').trim();
  }

  const db = new DatabaseSync(process.env.CUBE_DB || fileURLToPath(new URL('cube.db', dataDir)));
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  return createCore({ db, dataKey, notify, botToken: process.env.CUBE_BOT_TOKEN || '' });
}
