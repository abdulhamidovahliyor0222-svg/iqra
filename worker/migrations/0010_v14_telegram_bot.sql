-- Iqra — v12 per-user Telegram Bot integration (@iqra_uz_bot)
-- One-tap linking from Settings, two-way commands (/start /stats /review) and automatic notifications.
ALTER TABLE users ADD COLUMN telegram_chat_id TEXT;
ALTER TABLE users ADD COLUMN telegram_link_token TEXT;
ALTER TABLE users ADD COLUMN telegram_notify INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_users_telegram_link ON users(telegram_link_token);
CREATE INDEX IF NOT EXISTS idx_users_telegram_chat ON users(telegram_chat_id);

-- The client sends its top due words with the sync so /review can answer with real cards.
ALTER TABLE user_stats ADD COLUMN due_words_json TEXT NOT NULL DEFAULT '[]';
