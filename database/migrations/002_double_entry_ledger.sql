BEGIN;

ALTER TABLE circles DROP CONSTRAINT IF EXISTS circles_status_check;
ALTER TABLE circles ADD CONSTRAINT circles_status_check
  CHECK (status IN ('forming', 'active', 'paused', 'completed', 'cancelled'));

CREATE TABLE ledger_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_type text NOT NULL CHECK (owner_type IN ('user', 'circle', 'provider', 'treasury', 'protection_reserve', 'system')),
  owner_id text,
  account_type text NOT NULL CHECK (account_type IN ('asset', 'liability', 'revenue', 'expense', 'equity')),
  purpose text NOT NULL,
  currency text NOT NULL CHECK (char_length(currency) = 3),
  normal_balance text NOT NULL CHECK (normal_balance IN ('debit', 'credit')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'frozen', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_type, owner_id, purpose, currency)
);

CREATE TABLE ledger_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_type text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'posted', 'reversed')),
  effective_at timestamptz NOT NULL DEFAULT now(),
  posted_at timestamptz,
  idempotency_key text NOT NULL UNIQUE,
  correlation_id text,
  external_reference text,
  circle_id uuid REFERENCES circles(id) ON DELETE RESTRICT,
  round_id uuid REFERENCES rounds(id) ON DELETE RESTRICT,
  settlement_id uuid REFERENCES settlements(id) ON DELETE RESTRICT,
  reverses_transaction_id uuid UNIQUE REFERENCES ledger_transactions(id) ON DELETE RESTRICT,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'posted' AND posted_at IS NOT NULL) OR status <> 'posted')
);

CREATE TABLE ledger_postings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transaction_id uuid NOT NULL REFERENCES ledger_transactions(id) ON DELETE RESTRICT,
  ledger_account_id uuid NOT NULL REFERENCES ledger_accounts(id) ON DELETE RESTRICT,
  direction text NOT NULL CHECK (direction IN ('debit', 'credit')),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL CHECK (char_length(currency) = 3),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ledger_holds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_account_id uuid NOT NULL REFERENCES ledger_accounts(id) ON DELETE RESTRICT,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  purpose text NOT NULL,
  reference_type text NOT NULL,
  reference_id text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'captured', 'released', 'expired')),
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  UNIQUE (reference_type, reference_id, purpose),
  CHECK ((status = 'active' AND resolved_at IS NULL) OR status <> 'active')
);

CREATE TABLE ledger_balance_snapshots (
  ledger_account_id uuid NOT NULL REFERENCES ledger_accounts(id) ON DELETE RESTRICT,
  currency text NOT NULL CHECK (char_length(currency) = 3),
  posted_debits_minor bigint NOT NULL,
  posted_credits_minor bigint NOT NULL,
  held_minor bigint NOT NULL CHECK (held_minor >= 0),
  last_posting_id bigint NOT NULL,
  calculated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ledger_account_id, calculated_at)
);

CREATE TABLE reconciliation_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL,
  currency text NOT NULL CHECK (char_length(currency) = 3),
  expected_minor bigint NOT NULL,
  observed_minor bigint NOT NULL,
  difference_minor bigint GENERATED ALWAYS AS (observed_minor - expected_minor) STORED,
  status text NOT NULL CHECK (status IN ('matched', 'investigating', 'resolved')),
  statement_reference text,
  observed_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  CHECK ((difference_minor = 0 AND status IN ('matched', 'resolved')) OR difference_minor <> 0 OR status = 'resolved')
);

CREATE INDEX ledger_postings_transaction_idx ON ledger_postings (transaction_id);
CREATE INDEX ledger_postings_account_idx ON ledger_postings (ledger_account_id, id);
CREATE INDEX ledger_transactions_correlation_idx ON ledger_transactions (correlation_id, created_at);
CREATE INDEX ledger_holds_active_idx ON ledger_holds (ledger_account_id, status) WHERE status = 'active';
CREATE INDEX reconciliation_open_idx ON reconciliation_records (source, currency, status) WHERE status = 'investigating';

CREATE FUNCTION reject_posted_ledger_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Posted ledger records are immutable; create a reversal transaction';
END;
$$;

CREATE TRIGGER ledger_postings_no_update
BEFORE UPDATE OR DELETE ON ledger_postings
FOR EACH ROW EXECUTE FUNCTION reject_posted_ledger_mutation();

CREATE FUNCTION enforce_posting_currency() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  account_currency text;
  transaction_status text;
BEGIN
  SELECT currency INTO account_currency FROM ledger_accounts WHERE id = NEW.ledger_account_id;
  IF account_currency IS DISTINCT FROM NEW.currency THEN
    RAISE EXCEPTION 'Posting currency % does not match ledger account currency %', NEW.currency, account_currency;
  END IF;
  SELECT status INTO transaction_status FROM ledger_transactions WHERE id = NEW.transaction_id;
  IF transaction_status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Postings can only be added to pending transactions';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER ledger_postings_currency_guard
BEFORE INSERT ON ledger_postings
FOR EACH ROW EXECUTE FUNCTION enforce_posting_currency();

CREATE FUNCTION enforce_balanced_ledger_transaction() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  unbalanced_currency text;
BEGIN
  IF NEW.status = 'posted' AND OLD.status = 'pending' THEN
    SELECT currency INTO unbalanced_currency
    FROM ledger_postings
    WHERE transaction_id = NEW.id
    GROUP BY currency
    HAVING sum(CASE WHEN direction = 'debit' THEN amount_minor ELSE 0 END)
        <> sum(CASE WHEN direction = 'credit' THEN amount_minor ELSE 0 END)
    LIMIT 1;

    IF unbalanced_currency IS NOT NULL THEN
      RAISE EXCEPTION 'Ledger transaction % is unbalanced for %', NEW.id, unbalanced_currency;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ledger_postings WHERE transaction_id = NEW.id) THEN
      RAISE EXCEPTION 'Ledger transaction % has no postings', NEW.id;
    END IF;
  ELSIF OLD.status <> NEW.status AND NOT (OLD.status = 'posted' AND NEW.status = 'reversed') THEN
    RAISE EXCEPTION 'Invalid ledger transaction status transition from % to %', OLD.status, NEW.status;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER ledger_transaction_balance_guard
BEFORE UPDATE OF status ON ledger_transactions
FOR EACH ROW EXECUTE FUNCTION enforce_balanced_ledger_transaction();

CREATE VIEW ledger_account_balances AS
SELECT
  account.id AS ledger_account_id,
  account.currency,
  account.normal_balance,
  COALESCE(sum(CASE WHEN posting.direction = 'debit' THEN posting.amount_minor ELSE 0 END), 0) AS posted_debits_minor,
  COALESCE(sum(CASE WHEN posting.direction = 'credit' THEN posting.amount_minor ELSE 0 END), 0) AS posted_credits_minor,
  CASE
    WHEN account.normal_balance = 'debit'
      THEN COALESCE(sum(CASE WHEN posting.direction = 'debit' THEN posting.amount_minor ELSE -posting.amount_minor END), 0)
    ELSE COALESCE(sum(CASE WHEN posting.direction = 'credit' THEN posting.amount_minor ELSE -posting.amount_minor END), 0)
  END AS posted_balance_minor,
  COALESCE((
    SELECT sum(hold.amount_minor)
    FROM ledger_holds hold
    WHERE hold.ledger_account_id = account.id AND hold.status = 'active'
  ), 0) AS held_minor
FROM ledger_accounts account
LEFT JOIN ledger_postings posting ON posting.ledger_account_id = account.id
GROUP BY account.id;

COMMIT;
