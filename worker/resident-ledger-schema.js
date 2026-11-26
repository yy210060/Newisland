export const ledgerSchema = `
CREATE TABLE simulation_clock (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  epoch INTEGER NOT NULL,
  accounted_until INTEGER NOT NULL,
  travel_epoch INTEGER,
  ledger_commit TEXT NOT NULL DEFAULT '',
  ledger_write_day INTEGER NOT NULL DEFAULT -1,
  ledger_writes INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE resident_import (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  source_commit TEXT NOT NULL,
  last_event TEXT NOT NULL DEFAULT '',
  complete INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE ledger (
  event_id TEXT NOT NULL,
  resident TEXT NOT NULL,
  kind TEXT NOT NULL,
  amount INTEGER NOT NULL,
  label TEXT NOT NULL,
  place TEXT NOT NULL,
  occurred INTEGER NOT NULL,
  item_key TEXT,
  display_at INTEGER,
  PRIMARY KEY (resident, occurred DESC, event_id)
) WITHOUT ROWID;
CREATE UNIQUE INDEX ledger_event_id ON ledger(event_id);
CREATE INDEX ledger_souvenir_lookup ON ledger(display_at, resident) WHERE kind = 'souvenir';

CREATE TABLE resident_latest (
  resident TEXT PRIMARY KEY,
  balance_delta INTEGER NOT NULL DEFAULT 0,
  income INTEGER NOT NULL DEFAULT 0,
  expenses INTEGER NOT NULL DEFAULT 0,
  activities INTEGER NOT NULL DEFAULT 0,
  souvenirs TEXT NOT NULL DEFAULT '{}',
  pending_souvenirs TEXT NOT NULL DEFAULT '[]'
) WITHOUT ROWID;

`;

export const ledgerTriggers = `
CREATE TRIGGER ledger_purchase_requires_funds
BEFORE INSERT ON ledger
WHEN NEW.kind IN ('shop', 'souvenir') AND
  120 + coalesce((SELECT balance_delta FROM resident_latest WHERE resident = NEW.resident), 0) + NEW.amount < 0
BEGIN
  SELECT RAISE(IGNORE);
END;

CREATE TRIGGER ledger_updates_resident_latest
AFTER INSERT ON ledger
BEGIN
  INSERT INTO resident_latest(resident, balance_delta, income, expenses, activities, souvenirs, pending_souvenirs)
  VALUES (
    NEW.resident, NEW.amount, CASE WHEN NEW.kind = 'shift' THEN NEW.amount ELSE 0 END,
    CASE WHEN NEW.kind IN ('shop', 'souvenir') THEN -NEW.amount ELSE 0 END, NEW.kind = 'hobby',
    CASE WHEN NEW.kind = 'souvenir' AND NEW.item_key IS NOT NULL AND NEW.display_at IS NOT NULL
      THEN json_object(NEW.item_key, 1) ELSE '{}' END,
    CASE WHEN NEW.kind = 'souvenir' AND NEW.item_key IS NOT NULL AND NEW.display_at IS NOT NULL
      THEN json_array(json_array(NEW.item_key, NEW.display_at)) ELSE '[]' END
  )
  ON CONFLICT(resident) DO UPDATE SET
    balance_delta = balance_delta + excluded.balance_delta, income = income + excluded.income,
    expenses = expenses + excluded.expenses, activities = activities + excluded.activities,
    souvenirs = CASE WHEN excluded.souvenirs = '{}' THEN resident_latest.souvenirs
      ELSE json_set(resident_latest.souvenirs, '$.' || json_quote(NEW.item_key),
        1 + coalesce(json_extract(resident_latest.souvenirs, '$.' || json_quote(NEW.item_key)), 0)) END,
    pending_souvenirs = CASE WHEN excluded.pending_souvenirs = '[]' THEN resident_latest.pending_souvenirs
      ELSE json_insert(resident_latest.pending_souvenirs, '$[#]', json_array(NEW.item_key, NEW.display_at)) END;
END;
`;
