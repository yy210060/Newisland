ALTER TABLE promo_items ADD COLUMN source_url TEXT;

CREATE TABLE promo_uploads (
  id TEXT PRIMARY KEY,
  upload_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  base_version TEXT,
  channel TEXT NOT NULL CHECK(channel IN ('carousel', 'screen')),
  title TEXT NOT NULL,
  size INTEGER NOT NULL,
  part_size INTEGER NOT NULL,
  finishing INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE TABLE promo_upload_parts (
  upload TEXT NOT NULL REFERENCES promo_uploads(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  etag TEXT NOT NULL,
  PRIMARY KEY(upload, number)
);

CREATE TABLE promo_media_cleanup (key TEXT PRIMARY KEY);
