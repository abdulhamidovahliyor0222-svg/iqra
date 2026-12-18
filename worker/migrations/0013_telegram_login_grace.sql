-- v15: the bot's «🚀 Iqra'ga qaytish» button opens /?tg_login=<code> in Telegram's in-app browser.
-- A finished login code stays redeemable for a short 30-second grace window (claimed_at) so both
-- the original polling tab and the Telegram return tab can sign in cleanly.
ALTER TABLE telegram_login_codes ADD COLUMN claimed_at INTEGER;
