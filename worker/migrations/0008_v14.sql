-- Iqra — v12/v14 migration
-- 1. Telegram + KakaoTalk sign-in columns on users
-- 2. Public pre-signup AI concierge rate limit (per IP, per KST day, 12/day)
-- 3. Real learner stats for Jamoa: friend streaks and the Speaking Minutes leaderboard

ALTER TABLE users ADD COLUMN telegram_id TEXT;
ALTER TABLE users ADD COLUMN kakao_id TEXT;
ALTER TABLE users ADD COLUMN onboarded INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_telegram ON users(telegram_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_kakao ON users(kakao_id);

CREATE TABLE IF NOT EXISTS public_chat_rate (
  ip         TEXT NOT NULL,
  day        TEXT NOT NULL,
  count      INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (ip, day)
);
CREATE INDEX IF NOT EXISTS idx_public_chat_rate_updated ON public_chat_rate(updated_at);

CREATE TABLE IF NOT EXISTS user_stats (
  user_id        TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  streak         INTEGER NOT NULL DEFAULT 0,
  speak_minutes  INTEGER NOT NULL DEFAULT 0,
  xp             INTEGER NOT NULL DEFAULT 0,
  updated_at     INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_stats_speak ON user_stats(speak_minutes DESC);
