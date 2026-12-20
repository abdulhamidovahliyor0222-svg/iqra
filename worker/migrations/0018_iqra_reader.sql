-- Iqra — v21 · Legal Book Library & Reader (0018_iqra_reader.sql)
-- Library catalog (`books`), section texts (`book_sections`), cached AI study packs
-- (`book_ai_cache`), per-learner progress / highlights / notes and private BYO-PDF uploads.
-- All statements are IF NOT EXISTS so the file is safe to re-run.
--
-- Licence law enforced in code (see worker/src/reader.ts):
--   access_mode = 'reader' → hosted text, read + gloss + AI when derivatives_allowed = 1
--   access_mode = 'link'   → official link-only card (host_allowed = 0, derivatives_allowed = 0)
--   access_mode = 'pdf'    → private BYO-PDF (owner only, never public)
--   lang_scope  = 'both' | 'uz' | 'en' → strictly filtered by the active uiLang

CREATE TABLE IF NOT EXISTS books (
  id                   TEXT PRIMARY KEY,              -- 'orig-l2-first-part-time', 'pd-unusu-joeun-nal', 'pdf:<userId>:<pdfId>'
  slug                 TEXT NOT NULL UNIQUE,
  kind                 TEXT NOT NULL DEFAULT 'book',  -- 'book' | 'textbook' | 'story' | 'oer' | 'pdf' | 'link'
  tier                 TEXT NOT NULL DEFAULT 'A',     -- A host+transform | B host-unmodified | C link-only | D byo-pdf | E iqra-original
  access_mode          TEXT NOT NULL DEFAULT 'reader',-- reader | link | pdf
  source               TEXT NOT NULL DEFAULT 'iqra',  -- iqra | wikisource | gongu | storyweaver | gsf | kogl1 | kogl3 | kogl4 | fsi | kimchi | wikibooks | krdict | encykorea | user
  source_url           TEXT NOT NULL DEFAULT '',
  source_id            TEXT NOT NULL DEFAULT '',
  title_ko             TEXT NOT NULL,
  title_uz             TEXT NOT NULL DEFAULT '',
  title_en             TEXT NOT NULL DEFAULT '',
  author               TEXT NOT NULL DEFAULT '',
  description_uz       TEXT NOT NULL DEFAULT '',
  description_en       TEXT NOT NULL DEFAULT '',
  license_code         TEXT NOT NULL DEFAULT 'IQRA',  -- PD | CC0 | CC-BY-4.0 | CC-BY-SA-4.0 | CC-BY-SA-2.0-KR | KOGL-1 | KOGL-2 | KOGL-3 | KOGL-4 | CC-BY-NC-4.0 | CC-BY-NC-SA-4.0 | CC-BY-ND-4.0 | CC-BY-NC-ND-4.0 | ARR | IQRA | BYO-PDF
  license_url          TEXT NOT NULL DEFAULT '',
  attribution          TEXT NOT NULL DEFAULT '',
  license_evidence     TEXT NOT NULL DEFAULT '',      -- URL / note where the badge or template was verified
  verified_at          TEXT NOT NULL DEFAULT '',      -- ISO date
  host_allowed         INTEGER NOT NULL DEFAULT 1,
  derivatives_allowed  INTEGER NOT NULL DEFAULT 1,    -- 0 → AI study tools return 403 (§8.4)
  translate_allowed    INTEGER NOT NULL DEFAULT 1,
  ai_allowed           INTEGER NOT NULL DEFAULT 1,
  level                INTEGER NOT NULL DEFAULT 1,    -- 0..5
  track                TEXT NOT NULL DEFAULT 'general', -- general | kiip | topik
  lang_mode            TEXT NOT NULL DEFAULT 'ko-uz', -- ko-uz | ko-en | bilingual | ko-only
  lang_scope           TEXT NOT NULL DEFAULT 'both',  -- both | uz | en — which uiLang may see this book
  word_count           INTEGER NOT NULL DEFAULT 0,
  minutes              INTEGER NOT NULL DEFAULT 0,
  section_count        INTEGER NOT NULL DEFAULT 0,
  cover_hue            INTEGER NOT NULL DEFAULT 165,  -- 0..359
  content_key          TEXT NOT NULL DEFAULT '',
  external_url         TEXT NOT NULL DEFAULT '',      -- link-only outbound URL
  requires_login       INTEGER NOT NULL DEFAULT 0,    -- Nuri-Sejonghakdang / kcenter
  glossary_json        TEXT NOT NULL DEFAULT '[]',    -- [{ko, uz, en, ro}]
  questions_json       TEXT NOT NULL DEFAULT '[]',    -- [{q_ko, q_uz, q_en, options_uz[4], options_en[4], answer, why_uz, why_en}]
  status               TEXT NOT NULL DEFAULT 'published', -- draft | published | hidden
  sort_order           INTEGER NOT NULL DEFAULT 0,
  created_at           INTEGER NOT NULL,
  updated_at           INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_books_status_level ON books(status, level, sort_order);
CREATE INDEX IF NOT EXISTS idx_books_scope ON books(status, lang_scope, level);

CREATE TABLE IF NOT EXISTS book_sections (
  book_id      TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  idx          INTEGER NOT NULL,                      -- 0-based page/section
  title_ko     TEXT NOT NULL DEFAULT '',
  title_uz     TEXT NOT NULL DEFAULT '',
  title_en     TEXT NOT NULL DEFAULT '',
  content_ko   TEXT NOT NULL DEFAULT '',              -- Korean text (paragraphs separated by \n\n)
  content_uz   TEXT NOT NULL DEFAULT '',              -- Uzbek edition / translation ('' → Korean stays)
  content_en   TEXT NOT NULL DEFAULT '',              -- English edition ('' → Korean stays)
  intro_uz     TEXT NOT NULL DEFAULT '',              -- short chapter intro in Uzbek (uiLang = uz)
  intro_en     TEXT NOT NULL DEFAULT '',              -- short chapter intro in English (uiLang = en)
  word_count   INTEGER NOT NULL DEFAULT 0,
  audio_key    TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (book_id, idx)
);

CREATE TABLE IF NOT EXISTS book_ai_cache (
  book_id       TEXT NOT NULL,
  section_id    INTEGER NOT NULL,
  lang          TEXT NOT NULL DEFAULT 'uz',           -- uz | en
  kind          TEXT NOT NULL,                        -- summary | flashcards | exercises
  payload_json  TEXT NOT NULL,
  model         TEXT NOT NULL DEFAULT '',
  provider      TEXT NOT NULL DEFAULT '',
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL,
  PRIMARY KEY (book_id, section_id, lang, kind)
);

CREATE INDEX IF NOT EXISTS idx_book_ai_cache_updated ON book_ai_cache(updated_at);

CREATE TABLE IF NOT EXISTS user_book_progress (
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id       TEXT NOT NULL,
  section_index INTEGER NOT NULL DEFAULT 0,
  char_offset   INTEGER NOT NULL DEFAULT 0,
  percent       REAL NOT NULL DEFAULT 0,              -- 0..1
  finished      INTEGER NOT NULL DEFAULT 0,
  minutes       INTEGER NOT NULL DEFAULT 0,
  last_read_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, book_id)
);

CREATE INDEX IF NOT EXISTS idx_ubp_user_recent ON user_book_progress(user_id, last_read_at DESC);

CREATE TABLE IF NOT EXISTS user_book_highlights (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id      TEXT NOT NULL,
  section_idx  INTEGER NOT NULL DEFAULT 0,
  quote        TEXT NOT NULL,
  start_offset INTEGER NOT NULL DEFAULT 0,
  end_offset   INTEGER NOT NULL DEFAULT 0,
  color        TEXT NOT NULL DEFAULT 'sage',          -- sage | gold | rose | sky
  page         INTEGER,                               -- BYO-PDF: 1-based page
  rects_json   TEXT NOT NULL DEFAULT '',
  created_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ubh_user_book ON user_book_highlights(user_id, book_id, section_idx);

CREATE TABLE IF NOT EXISTS user_book_notes (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id      TEXT NOT NULL,
  section_idx  INTEGER NOT NULL DEFAULT 0,
  highlight_id TEXT,                                  -- optional link to a highlight
  kind         TEXT NOT NULL DEFAULT 'note',          -- note | summary | bookmark
  body         TEXT NOT NULL DEFAULT '',
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ubn_user_book ON user_book_notes(user_id, book_id, section_idx);

-- Private PDFs uploaded by the learner (Tier D). Metadata mirrors user_files (the quota owner).
CREATE TABLE IF NOT EXISTS user_uploaded_pdfs (
  id           TEXT PRIMARY KEY,                      -- also the book_id suffix: 'pdf:<userId>:<id>'
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_id      TEXT NOT NULL,                         -- user_files.id
  title        TEXT NOT NULL DEFAULT '',
  author       TEXT NOT NULL DEFAULT '',
  size_bytes   INTEGER NOT NULL DEFAULT 0,
  page_count   INTEGER NOT NULL DEFAULT 0,
  r2_key       TEXT NOT NULL,                         -- user-pdfs/<userId>/<id>.pdf
  ocr_status   TEXT NOT NULL DEFAULT 'none',          -- none | partial | done
  ocr_json     TEXT NOT NULL DEFAULT '',              -- [{page, text}] when OCR / pasted text ran
  created_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_uup_user ON user_uploaded_pdfs(user_id, created_at DESC);
