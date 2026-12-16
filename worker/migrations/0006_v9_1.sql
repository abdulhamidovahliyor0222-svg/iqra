-- Iqra — v9.1 migration
-- A brute-force brake for the two doors that take a secret: the password form and the 6-digit code.
--
-- One row per failed attempt (`kind` = 'signin' | 'code'). The Worker counts the last ten minutes for
-- one email and for one IP before answering, so guessing 6 digits or a password costs more than it
-- can win: past the window the endpoint answers 429 instead of "wrong".

CREATE TABLE IF NOT EXISTS auth_attempts (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL,               -- 'signin' | 'code'
  email      TEXT NOT NULL DEFAULT '',
  ip         TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auth_attempts_email ON auth_attempts(kind, email, created_at);
CREATE INDEX IF NOT EXISTS idx_auth_attempts_ip ON auth_attempts(kind, ip, created_at);
