-- One row per note. Lists (checklist items, tags) are small and always read
-- with their note, so they are stored as JSON text rather than in tables of
-- their own.
CREATE TABLE IF NOT EXISTS notes (
  id          TEXT PRIMARY KEY NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'checklist')),
  title       TEXT NOT NULL DEFAULT '',
  body        TEXT NOT NULL DEFAULT '',
  items       TEXT NOT NULL DEFAULT '[]',
  color       TEXT NOT NULL DEFAULT 'none',
  tags        TEXT NOT NULL DEFAULT '[]',
  pinned      INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  -- Set when the note is deleted, so the deletion can be undone; rows still
  -- marked at the next launch are purged.
  deleted_at  INTEGER
);

CREATE INDEX IF NOT EXISTS idx_notes_updated ON notes (updated_at);
