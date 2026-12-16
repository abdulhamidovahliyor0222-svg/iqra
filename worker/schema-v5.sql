-- KIIP Uzbek Prep — v5 schema additions
-- Placement results, the BYOK key vault, and the 6-digit email sign-in codes.
-- Every statement is IF NOT EXISTS, so this file is safe to run on the live database more than once.

CREATE TABLE IF NOT EXISTS placements (
  user_id      TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  stage        INTEGER NOT NULL,          -- 0–5, the KIIP stage the mini test points at
  score        INTEGER NOT NULL,          -- correct answers out of 5
  tier         TEXT NOT NULL,             -- core | standard | full (daily target)
  answers_json TEXT NOT NULL DEFAULT '[]',
  updated_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS vault_keys (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider    TEXT NOT NULL,               -- gemini | openrouter
  ciphertext  BLOB NOT NULL,               -- AES-256-GCM, AAD = byok:{user_id}:{provider}
  iv          BLOB NOT NULL,               -- 12 random bytes per record
  key_version INTEGER NOT NULL,
  last4       TEXT NOT NULL,               -- for "…a1b2", never the key itself
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, provider)
);

CREATE TABLE IF NOT EXISTS email_codes (
  id           TEXT PRIMARY KEY,
  email        TEXT NOT NULL,
  code_hash    TEXT NOT NULL,              -- SHA-256(secret:email-login:email:code)
  attempts     INTEGER NOT NULL DEFAULT 0,
  expires_at   INTEGER NOT NULL,
  consumed_at  INTEGER,
  created_at   INTEGER NOT NULL,
  ip           TEXT NOT NULL DEFAULT '',
  browser_hash TEXT NOT NULL DEFAULT '',   -- binds the code to the browser that asked for it
  purpose      TEXT NOT NULL DEFAULT 'login' -- 'login' | 'signup'
);

CREATE INDEX IF NOT EXISTS idx_email_codes_email ON email_codes(email, created_at);
CREATE INDEX IF NOT EXISTS idx_vault_keys_user ON vault_keys(user_id);
