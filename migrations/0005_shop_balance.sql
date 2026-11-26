-- Every ordinary resident starts with 120 coins. Account each checkout in time order.
CREATE TRIGGER ledger_shop_requires_funds
BEFORE INSERT ON ledger
WHEN NEW.kind = 'shop' AND (
  120 + coalesce((SELECT sum(amount) FROM ledger
    WHERE resident = NEW.resident AND occurred <= NEW.occurred), 0) + NEW.amount < 0
)
BEGIN
  SELECT RAISE(IGNORE);
  END;
