-- Схема ядра cube CRM. Пишется так, чтобы без изменений логики перенести на PostgreSQL.
-- Поля *_enc — зашифрованы (AES-256-GCM), *_idx — слепой индекс (HMAC) для поиска.

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email_idx     TEXT UNIQUE,
  email_enc     TEXT,
  phone_idx     TEXT UNIQUE,
  phone_enc     TEXT,
  pass_hash     TEXT NOT NULL,
  failed        INTEGER NOT NULL DEFAULT 0,
  locked_until  INTEGER NOT NULL DEFAULT 0,
  tg_idx        TEXT UNIQUE,
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL
);

-- Коды восстановления пароля (храним только хеш кода)
CREATE TABLE IF NOT EXISTS reset_codes (
  user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code_hash  TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0
);

-- Воронка — основа ядра
CREATE TABLE IF NOT EXISTS stages (
  id       TEXT PRIMARY KEY,
  user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name     TEXT NOT NULL,
  pos      INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS clients (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name_enc    TEXT NOT NULL,
  phone_enc   TEXT,
  phone_idx   TEXT,
  source      TEXT NOT NULL DEFAULT 'manual',  -- manual | avito | cian | yandex | telegram | whatsapp | max
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS clients_user ON clients(user_id);
CREATE INDEX IF NOT EXISTS clients_phone ON clients(user_id, phone_idx);

CREATE TABLE IF NOT EXISTS deals (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id    TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  stage_id     TEXT NOT NULL REFERENCES stages(id),
  budget       INTEGER,
  params       TEXT NOT NULL DEFAULT '{}',   -- тип жилья, район и т. п. (JSON)
  lost_reason  TEXT,
  updated_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS deals_user ON deals(user_id);

-- Объекты агента и их публикации на площадках
CREATE TABLE IF NOT EXISTS objects (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data        TEXT NOT NULL,                 -- поля объекта (JSON), проверяются core/object-rules
  status      TEXT NOT NULL DEFAULT 'draft', -- draft | active | archived
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS publications (
  object_id    TEXT NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
  platform     TEXT NOT NULL,                -- avito | cian | yandex
  status       TEXT NOT NULL,                -- queued | moderation | published | rejected | removed
  external_id  TEXT,
  stats        TEXT NOT NULL DEFAULT '{}',   -- просмотры, контакты, избранное, звонки (JSON)
  updated_at   INTEGER NOT NULL,
  PRIMARY KEY (object_id, platform)
);

-- Подключения площадок и мессенджеров: ключи доступа только в зашифрованном виде
CREATE TABLE IF NOT EXISTS integrations (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform    TEXT NOT NULL,                 -- PLATFORMS в core.js: площадки, мессенджеры, телефония, календарь, почта, «Мой налог»
  creds_enc   TEXT,
  status      TEXT NOT NULL DEFAULT 'off',
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, platform)
);

CREATE TABLE IF NOT EXISTS subscriptions (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL DEFAULT 'starter' CHECK (plan IN ('starter', 'comfort', 'pro')),
  requested_plan TEXT CHECK (requested_plan IN ('starter', 'comfort', 'pro'))
);

CREATE TABLE IF NOT EXISTS contracts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body_enc TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS contracts_owner ON contracts(user_id, created_at);

-- Шаблоны договоров агента: свои рыбы и правки стандартных (id стандартной — её id), тело шифруется
CREATE TABLE IF NOT EXISTS contract_templates (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body_enc TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, id)
);

-- Рабочая база агента из приложения: клиенты, объекты, задачи, лента, связи, профиль. Один ключ — один раздел, тело шифруется
CREATE TABLE IF NOT EXISTS user_data (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  body_enc TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, key)
);
