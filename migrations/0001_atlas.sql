CREATE TABLE claims (
  kind TEXT NOT NULL CHECK (kind IN ('resident', 'animal')),
  item TEXT NOT NULL,
  owner TEXT NOT NULL,
  profile TEXT NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (kind, item)
);
CREATE UNIQUE INDEX one_resident_per_owner ON claims(owner) WHERE kind = 'resident';
CREATE INDEX claims_owner ON claims(owner);

CREATE TABLE plaza_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname TEXT NOT NULL,
  island TEXT NOT NULL,
  message TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE INDEX plaza_island_index ON plaza_messages(island, id DESC);

CREATE TABLE simulation_clock (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  epoch INTEGER NOT NULL,
  accounted_until INTEGER NOT NULL
);

CREATE TABLE ledger (
  event_id TEXT PRIMARY KEY,
  resident TEXT NOT NULL,
  kind TEXT NOT NULL,
  amount INTEGER NOT NULL,
  label TEXT NOT NULL,
  place TEXT NOT NULL,
  occurred INTEGER NOT NULL
);
CREATE INDEX ledger_resident_time ON ledger(resident, occurred DESC);
