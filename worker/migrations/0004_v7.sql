-- KIIP Uzbek Prep — v7 migration
-- 1. unique .handle IDs, AI credits + daily allowance, referrals
-- 2. the Instagram/HelloTalk-style social circle (Jamoa): stories, posts, likes, comments, follows
-- 3. QR-verifiable certificates

-- ── 1. identity, AI credits and referrals ─────────────────────────────────
-- Existing accounts keep NULL until the Worker gives them one on their next request
-- (SQLite allows several NULLs in a unique index).
ALTER TABLE users ADD COLUMN handle TEXT;
ALTER TABLE users ADD COLUMN ai_credits INTEGER NOT NULL DEFAULT 20;   -- welcome bonus + referral rewards
ALTER TABLE users ADD COLUMN ai_used_today INTEGER NOT NULL DEFAULT 0; -- turns used today (free + bonus)
ALTER TABLE users ADD COLUMN ai_last_reset TEXT;                       -- the KST date the counter belongs to
ALTER TABLE users ADD COLUMN referred_by TEXT;                         -- users.id of the referrer, once
ALTER TABLE users ADD COLUMN referral_code TEXT;                       -- the code this account shares
ALTER TABLE users ADD COLUMN referral_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN referral_credited INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;       -- seeded community accounts

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_handle ON users(LOWER(handle));
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral ON users(referral_code);

-- ── 2. the social circle ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS social_stories (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL DEFAULT 'streak',     -- streak | score | tip | question
  text       TEXT NOT NULL DEFAULT '',
  badge      TEXT NOT NULL DEFAULT '',           -- e.g. '12 kun', 'KIIP 78'
  bg_style   TEXT NOT NULL DEFAULT 'blue',       -- blue | mint | violet | amber
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_social_stories_live ON social_stories(expires_at);

CREATE TABLE IF NOT EXISTS social_posts (
  id             TEXT PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind           TEXT NOT NULL DEFAULT 'note',   -- result | note | question | tip
  title          TEXT NOT NULL DEFAULT '',
  body           TEXT NOT NULL DEFAULT '',
  score_tag      TEXT NOT NULL DEFAULT '',       -- 'KIIP 78/100', 'TOPIK II 3급'
  likes_count    INTEGER NOT NULL DEFAULT 0,
  comments_count INTEGER NOT NULL DEFAULT 0,
  created_at     INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_social_posts_created ON social_posts(created_at DESC);

CREATE TABLE IF NOT EXISTS social_likes (
  post_id    TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS social_comments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id    TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_social_comments_post ON social_comments(post_id, created_at);

CREATE TABLE IF NOT EXISTS social_follows (
  follower_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   INTEGER NOT NULL,
  PRIMARY KEY (follower_id, following_id)
);

CREATE INDEX IF NOT EXISTS idx_social_follows_following ON social_follows(following_id);

-- ── 3. certificates ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS certificates (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_name   TEXT NOT NULL,
  recipient_handle TEXT NOT NULL DEFAULT '',
  exam_type        TEXT NOT NULL DEFAULT 'KIIP',  -- KIIP | TOPIK I | TOPIK II | Umumiy koreys tili
  title            TEXT NOT NULL DEFAULT '',      -- the paper or mock the learner completed
  score            REAL NOT NULL DEFAULT 0,
  max_score        REAL NOT NULL DEFAULT 100,
  level_label      TEXT NOT NULL DEFAULT '',
  issued_at        INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_certificates_user ON certificates(user_id, issued_at DESC);
