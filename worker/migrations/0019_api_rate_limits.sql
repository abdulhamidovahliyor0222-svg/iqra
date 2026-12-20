-- Iqra hardening (2026-12-20) — durable fixed-window rate-limit buckets for the endpoints that
-- spend real AI / OCR / TTS credit or create rows without a per-user credit:
-- guest AI Ustoz, dialogue, video guides, studio packs, PDF OCR, uncached TTS, BYOK key tests and
-- sign-up. Shared across Worker isolates; keys are `scope:identity` where identity is an internal
-- user id or a hashed IP (raw IP addresses are never written to this table).
CREATE TABLE IF NOT EXISTS api_rate_limits (
  bucket_key   TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count        INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_api_rate_limits_window ON api_rate_limits(window_start);
