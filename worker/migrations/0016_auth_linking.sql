-- Iqra — v16.4 · one-account sign-in follow-up (#10714)
-- A Telegram 1-tap login started from a signed-in browser remembers which Iqra account asked for
-- it (target_user_id), so the bot webhook attaches that Telegram identity to the account instead
-- of creating a separate one. NULL means an ordinary signed-out sign-in.
ALTER TABLE telegram_login_codes ADD COLUMN target_user_id TEXT;
