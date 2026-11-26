ALTER TABLE simulation_clock ADD COLUMN ledger_commit TEXT NOT NULL DEFAULT '';
ALTER TABLE simulation_clock ADD COLUMN ledger_write_day INTEGER NOT NULL DEFAULT -1;
ALTER TABLE simulation_clock ADD COLUMN ledger_writes INTEGER NOT NULL DEFAULT 0;

-- A previous Worker must not settle a batch across this schema cutover.
CREATE TRIGGER simulation_clock_requires_ledger_commit
BEFORE UPDATE OF accounted_until ON simulation_clock
WHEN NEW.ledger_commit = OLD.ledger_commit
BEGIN
  SELECT RAISE(ABORT, 'Ledger writer must be updated');
END;

ALTER TABLE ledger RENAME TO ledger_before_snapshots;
DROP TRIGGER ledger_shop_requires_funds;
DROP TRIGGER ledger_souvenir_requires_funds;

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

INSERT INTO ledger SELECT event_id, resident, kind, amount, label, place, occurred, item_key, display_at
FROM ledger_before_snapshots;

CREATE TABLE resident_latest (
  resident TEXT PRIMARY KEY,
  balance_delta INTEGER NOT NULL DEFAULT 0,
  income INTEGER NOT NULL DEFAULT 0,
  expenses INTEGER NOT NULL DEFAULT 0,
  activities INTEGER NOT NULL DEFAULT 0,
  souvenirs TEXT NOT NULL DEFAULT '{}',
  pending_souvenirs TEXT NOT NULL DEFAULT '[]'
) WITHOUT ROWID;

WITH RECURSIVE residents(n) AS (
  SELECT 1 UNION ALL SELECT n + 1 FROM residents WHERE n < 50
)
INSERT INTO resident_latest(resident) SELECT printf('resident-%02d', n) FROM residents;

INSERT INTO resident_latest(resident, balance_delta, income, expenses, activities)
SELECT resident, sum(amount), sum(CASE WHEN kind = 'shift' THEN amount ELSE 0 END),
       sum(CASE WHEN kind IN ('shop', 'souvenir') THEN -amount ELSE 0 END), sum(kind = 'hobby')
FROM ledger_before_snapshots GROUP BY resident
ON CONFLICT(resident) DO UPDATE SET balance_delta = excluded.balance_delta, income = excluded.income,
  expenses = excluded.expenses, activities = excluded.activities;

UPDATE resident_latest AS latest SET
  souvenirs = (
    SELECT json_group_object(item_key, copies) FROM (
      SELECT item_key, count(*) AS copies FROM ledger
      WHERE resident = latest.resident AND kind = 'souvenir' AND item_key IS NOT NULL AND display_at IS NOT NULL
      GROUP BY item_key
    )
  ),
  pending_souvenirs = (
    SELECT json_group_array(json_array(item_key, display_at)) FROM ledger
    WHERE resident = latest.resident AND kind = 'souvenir' AND item_key IS NOT NULL
      AND display_at > (SELECT accounted_until FROM simulation_clock WHERE singleton = 1)
  )
WHERE EXISTS (SELECT 1 FROM ledger WHERE resident = latest.resident AND kind = 'souvenir');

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
