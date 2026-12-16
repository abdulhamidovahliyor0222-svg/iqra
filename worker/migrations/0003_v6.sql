-- KIIP Uzbek Prep — v6 migration
-- 1. mandatory email verification for password sign-ups
-- 2. AI Ustoz threads (New Chat + So'nggi suhbatlar)
-- 3. the per-user 1 GB upload vault (files live in R2, metadata in D1)

-- ── 1. email verification ──────────────────────────────────────────────────
-- Every account that already exists was created through Google, an email code or a password the
-- owner just typed; there is nothing left to prove, so they start verified.
ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;
UPDATE users SET email_verified = 1;

-- A code is issued for one purpose only: 'login' (6-digit sign-in) or 'signup' (new account).
ALTER TABLE email_codes ADD COLUMN purpose TEXT NOT NULL DEFAULT 'login';

-- ── 2. AI Ustoz conversations ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ai_threads (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL DEFAULT '',
  screen     TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ai_threads_user ON ai_threads(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS ai_messages (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id        TEXT NOT NULL REFERENCES ai_threads(id) ON DELETE CASCADE,
  user_id          TEXT NOT NULL,
  role             TEXT NOT NULL,              -- 'user' | 'agent'
  content          TEXT NOT NULL,
  engine           TEXT NOT NULL DEFAULT '',
  attachment_names TEXT NOT NULL DEFAULT '[]', -- JSON array of file names sent with the turn
  created_at       INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_thread ON ai_messages(thread_id, created_at);

-- ── 3. the 1 GB per-user vault ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_files (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  mime       TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL,
  r2_key     TEXT NOT NULL,
  purpose    TEXT NOT NULL DEFAULT 'upload',   -- 'upload' | 'ai' | 'study'
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_files_user ON user_files(user_id, created_at DESC);
