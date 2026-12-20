-- Iqra — v19 · KIIP & TOPIK newsletter (cron + /news)
-- One row per (user, edition): edition keys look like `open:kiip-pre-1:2026-12-22`,
-- `close:topik-ibt-17:2026-12-21` and `weekly:2026-12-21`, so a learner receives each alert or
-- weekly digest at most once even if the cron runs again on the same KST day.

CREATE TABLE IF NOT EXISTS newsletter_sends (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  edition_key TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT '',   -- opening | closing-tomorrow | weekly
  sent_at     INTEGER NOT NULL,
  UNIQUE (user_id, edition_key)
);

CREATE INDEX IF NOT EXISTS idx_newsletter_sends_user ON newsletter_sends(user_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_newsletter_sends_edition ON newsletter_sends(edition_key);
