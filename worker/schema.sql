-- KIIP Uzbek Prep — D1 schema
-- Users, sessions, cross-device state, cached AI video guides, agent history.

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  created_at    INTEGER NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 1   -- 0 until the 6-digit sign-up code is entered
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,          -- sha-256 of the bearer token, never the token itself
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS user_state (
  user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS video_guides (
  video_id       TEXT PRIMARY KEY,
  notes_uz       TEXT NOT NULL DEFAULT '',   -- the sections shown in "AI Konspekt"
  translation_uz TEXT NOT NULL DEFAULT '',   -- the unit title, translated
  flashcards_json TEXT NOT NULL DEFAULT '[]',
  quiz_json      TEXT NOT NULL DEFAULT '[]',
  guide_json     TEXT NOT NULL DEFAULT '{}', -- the whole validated guide
  model          TEXT NOT NULL DEFAULT '',
  updated_at     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_history (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      TEXT,
  role         TEXT NOT NULL,
  content      TEXT NOT NULL,
  actions_json TEXT NOT NULL DEFAULT '[]',
  created_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_agent_history_user ON agent_history(user_id, created_at);

-- v17: Video Studio Deep AI Study Packs cached per (video_id, lang).
CREATE TABLE IF NOT EXISTS studio_packs (
  video_id   TEXT NOT NULL,
  lang       TEXT NOT NULL DEFAULT 'uz',
  pack_json  TEXT NOT NULL,
  model      TEXT NOT NULL DEFAULT '',
  provider   TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (video_id, lang)
);
