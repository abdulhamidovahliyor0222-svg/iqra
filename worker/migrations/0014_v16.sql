-- Iqra — v16 migration
-- 1. user_identities: one row per sign-in provider (google · kakao · telegram · email) bound to a
--    single users.id, so one person can carry Google, KakaoTalk and Telegram on ONE account (#10173).
-- 2. Missing indexes found in the D1 query audit (social reads, sessions cleanup, email codes).

CREATE TABLE IF NOT EXISTS user_identities (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider         TEXT NOT NULL,               -- google | kakao | telegram | email
  provider_user_id TEXT NOT NULL,               -- Google sub / Kakao id / Telegram user id / email
  email            TEXT NOT NULL DEFAULT '',
  display_name     TEXT NOT NULL DEFAULT '',
  created_at       INTEGER NOT NULL
);

-- One provider identity can belong to exactly one Iqra account.
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_identities_provider ON user_identities(provider, provider_user_id);
CREATE INDEX IF NOT EXISTS idx_user_identities_user ON user_identities(user_id);
CREATE INDEX IF NOT EXISTS idx_user_identities_email ON user_identities(email);

-- ── query-audit indexes ────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_social_posts_user ON social_posts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_likes_user ON social_likes(user_id);
CREATE INDEX IF NOT EXISTS idx_social_comments_user ON social_comments(user_id);
CREATE INDEX IF NOT EXISTS idx_social_stories_user ON social_stories(user_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_email_codes_lookup ON email_codes(email, purpose, consumed_at);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_ai_messages_user ON ai_messages(user_id);
