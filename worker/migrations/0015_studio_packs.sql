-- Iqra — v17 migration
-- Video Studio Deep AI Study Packs, cached per (video_id, lang) so repeat taps are instant and free.
-- One row holds the whole validated pack JSON (notes, subtitles, 8+ flashcards, 5+ quiz questions).

CREATE TABLE IF NOT EXISTS studio_packs (
  video_id   TEXT NOT NULL,
  lang       TEXT NOT NULL DEFAULT 'uz',
  pack_json  TEXT NOT NULL,
  model      TEXT NOT NULL DEFAULT '',
  provider   TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (video_id, lang)
);

CREATE INDEX IF NOT EXISTS idx_studio_packs_updated ON studio_packs(updated_at);
