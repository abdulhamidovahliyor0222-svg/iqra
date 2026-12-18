-- Iqra — v12.1 · 1-tap native Telegram app sign-in (@iqra_uz_bot)
-- The browser asks for a one-time code, opens t.me/iqra_uz_bot?start=login_<code> (Telegram
-- Desktop / iOS opens straight into the bot), the webhook completes the session, and the browser
-- polls until it is done. The row is deleted the moment the browser takes the session.
CREATE TABLE IF NOT EXISTS telegram_login_codes (
  code TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'pending',   -- 'pending' | 'done' | 'claimed'
  user_id TEXT,
  session_token TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_telegram_login_codes_created ON telegram_login_codes(created_at);
