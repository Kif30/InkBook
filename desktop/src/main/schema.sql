PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS notebooks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Personal',
  cover TEXT NOT NULL DEFAULT 'cover-sage',
  favorite INTEGER NOT NULL DEFAULT 0,
  folder_id TEXT,
  deleted_at TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  font_defaults_json TEXT NOT NULL DEFAULT '{}',
  paper_appearance TEXT NOT NULL DEFAULT 'light',
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pages (
  id TEXT PRIMARY KEY,
  notebook_id TEXT NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  paper TEXT NOT NULL DEFAULT 'ruled',
  size TEXT NOT NULL DEFAULT 'A4',
  orientation TEXT NOT NULL DEFAULT 'portrait',
  width_mm REAL NOT NULL DEFAULT 210,
  height_mm REAL NOT NULL DEFAULT 297,
  drawing TEXT,
  layout_version INTEGER NOT NULL DEFAULT 0,
  legacy_content TEXT,
  deleted_at TEXT,
  original_position INTEGER,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS pages_notebook_order ON pages(notebook_id, position);
CREATE TABLE IF NOT EXISTS folders (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parent_id TEXT,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sticky_notes (
  id TEXT PRIMARY KEY,
  content TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#fff1bd',
  font_size INTEGER NOT NULL DEFAULT 15,
  x INTEGER NOT NULL DEFAULT 80,
  y INTEGER NOT NULL DEFAULT 80,
  width INTEGER NOT NULL DEFAULT 300,
  height INTEGER NOT NULL DEFAULT 270,
  launch INTEGER NOT NULL DEFAULT 1
);
