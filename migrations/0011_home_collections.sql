CREATE TABLE IF NOT EXISTS home_collections (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1), revision INTEGER NOT NULL, homes TEXT NOT NULL
);
INSERT OR IGNORE INTO home_collections VALUES(1,0,'{}');
