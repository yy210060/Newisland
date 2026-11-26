CREATE TABLE promo_sessions (
  token_hash TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX promo_sessions_expiry ON promo_sessions(expires);
