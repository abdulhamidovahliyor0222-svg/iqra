-- Iqra — v9 migration
-- 1. UGC moderation in Jamoa: reports and blocks (App Store 1.2 — a way to report and to block)
-- 2. the Aloqa form: messages kept in D1 as well as mailed, so a delivery failure loses nothing

-- ── 1. moderation ─────────────────────────────────────────────────────────
-- One row per report. `post_id` and `target_user_id` are kept as plain columns (no foreign keys) so a
-- report survives the deletion of the post or the account it points at — the evidence stays.
CREATE TABLE IF NOT EXISTS social_reports (
  id             TEXT PRIMARY KEY,
  reporter_id    TEXT NOT NULL,
  target_user_id TEXT NOT NULL DEFAULT '',
  post_id        TEXT NOT NULL DEFAULT '',
  reason         TEXT NOT NULL DEFAULT 'boshqa',   -- spam | nojo'ya | bezorilik | aldov | boshqa
  note           TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'open',     -- open | reviewed | removed
  created_at     INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_social_reports_open ON social_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_reports_target ON social_reports(target_user_id);

-- A block hides the blocked person's posts, stories and comments from the blocker's feed at once.
CREATE TABLE IF NOT EXISTS social_blocks (
  blocker_id TEXT NOT NULL,
  blocked_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id)
);

CREATE INDEX IF NOT EXISTS idx_social_blocks_blocked ON social_blocks(blocked_id);

-- ── 2. Aloqa ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS contact_messages (
  id         TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  ip         TEXT NOT NULL DEFAULT '',
  email      TEXT NOT NULL,
  name       TEXT NOT NULL DEFAULT '',
  topic      TEXT NOT NULL DEFAULT '',
  body       TEXT NOT NULL,
  delivered  INTEGER NOT NULL DEFAULT 0,        -- 1 when the mail provider accepted it
  ref        TEXT NOT NULL DEFAULT ''           -- the IQ-XXXXXX code the sender sees
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_ip ON contact_messages(ip, created_at);
CREATE INDEX IF NOT EXISTS idx_contact_messages_email ON contact_messages(email);
