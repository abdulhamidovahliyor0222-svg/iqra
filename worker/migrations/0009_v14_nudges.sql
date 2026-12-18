-- Iqra — v12 friend nudges («Turtki» / Wake up friend): one nudge per friend per day.
CREATE TABLE IF NOT EXISTS friend_nudges (
  id           TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL,
  to_user_id   TEXT NOT NULL,
  created_at   INTEGER NOT NULL,
  seen_at      INTEGER
);
CREATE INDEX IF NOT EXISTS idx_friend_nudges_to ON friend_nudges(to_user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_friend_nudges_pair ON friend_nudges(from_user_id, to_user_id, created_at);
