CREATE TABLE promo_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('image', 'video')),
  asset TEXT NOT NULL,
  poster TEXT NOT NULL,
  seconds INTEGER NOT NULL,
  rank INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  version TEXT NOT NULL
);
CREATE INDEX promo_items_order ON promo_items(rank, id);
