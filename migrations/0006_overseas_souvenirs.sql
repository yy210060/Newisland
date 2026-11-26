ALTER TABLE simulation_clock ADD COLUMN travel_epoch INTEGER;
ALTER TABLE ledger ADD COLUMN item_key TEXT;
ALTER TABLE ledger ADD COLUMN display_at INTEGER;
CREATE INDEX ledger_souvenir_display ON ledger(display_at, resident) WHERE kind = 'souvenir';

CREATE TRIGGER ledger_souvenir_requires_funds
BEFORE INSERT ON ledger
WHEN NEW.kind = 'souvenir' AND (
  120 + coalesce((SELECT sum(amount) FROM ledger
    WHERE resident = NEW.resident AND occurred <= NEW.occurred), 0) + NEW.amount < 0
)
BEGIN
  SELECT RAISE(IGNORE);
  END;
