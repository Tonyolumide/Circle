BEGIN;

ALTER TABLE circle_members
  ADD COLUMN required_deposit_minor bigint CHECK (required_deposit_minor > 0),
  ADD COLUMN security_deposit_remaining_minor bigint NOT NULL DEFAULT 0
    CHECK (security_deposit_remaining_minor >= 0);

CREATE TABLE circle_protection_policies (
  circle_id uuid PRIMARY KEY REFERENCES circles(id) ON DELETE CASCADE,
  protection_type text NOT NULL CHECK (protection_type IN ('member_backed', 'reserve_backed')),
  payout_guaranteed boolean NOT NULL,
  early_slot_rule text NOT NULL CHECK (early_slot_rule IN ('earned', 'underwritten')),
  required_coverage_minor bigint NOT NULL DEFAULT 0 CHECK (required_coverage_minor >= 0),
  coverage_limit_minor bigint NOT NULL CHECK (coverage_limit_minor >= required_coverage_minor),
  currency text NOT NULL CHECK (char_length(currency) = 3),
  guarantor_name text,
  policy_version integer NOT NULL DEFAULT 1 CHECK (policy_version > 0),
  accepted_terms_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (protection_type = 'member_backed' AND payout_guaranteed = false AND required_coverage_minor = 0)
    OR
    (protection_type = 'reserve_backed' AND payout_guaranteed = true AND required_coverage_minor > 0 AND guarantor_name IS NOT NULL)
  )
);

CREATE TABLE protection_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_id uuid NOT NULL UNIQUE REFERENCES circles(id) ON DELETE RESTRICT,
  protection_ledger_account_id uuid NOT NULL REFERENCES ledger_accounts(id) ON DELETE RESTRICT,
  required_minor bigint NOT NULL CHECK (required_minor > 0),
  reserved_minor bigint NOT NULL CHECK (reserved_minor >= required_minor),
  remaining_minor bigint NOT NULL CHECK (remaining_minor >= 0 AND remaining_minor <= reserved_minor),
  currency text NOT NULL CHECK (char_length(currency) = 3),
  status text NOT NULL CHECK (status IN ('pending', 'reserved', 'exhausted', 'released', 'cancelled')),
  reserved_at timestamptz,
  released_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'reserved' AND reserved_at IS NOT NULL) OR status <> 'reserved'),
  CHECK ((status = 'released' AND released_at IS NOT NULL) OR status <> 'released')
);

ALTER TABLE ledger_accounts
  ADD CONSTRAINT ledger_account_fund_separation CHECK (
    (
      purpose NOT LIKE 'protocol-fee%'
      OR (owner_type = 'treasury' AND account_type IN ('liability', 'revenue'))
    )
    AND
    (
      purpose NOT LIKE 'reserved-protection%'
      OR (owner_type = 'protection_reserve' AND account_type IN ('asset', 'liability', 'equity'))
    )
  );

CREATE FUNCTION enforce_circle_activation_funding() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  member_count integer;
  funded_count integer;
  protection_type text;
  required_coverage bigint;
  reserved_coverage bigint;
  reservation_status text;
BEGIN
  IF NEW.status = 'active' AND OLD.status = 'forming' AND NEW.mode = 'protected' THEN
    SELECT count(*), count(*) FILTER (
      WHERE required_deposit_minor IS NOT NULL
        AND security_deposit_remaining_minor >= required_deposit_minor
    )
    INTO member_count, funded_count
    FROM circle_members
    WHERE circle_id = NEW.id;

    IF member_count < 2 OR member_count <> funded_count THEN
      RAISE EXCEPTION 'Protected circle % cannot activate until every position-sensitive deposit is funded', NEW.id;
    END IF;

    SELECT policy.protection_type, policy.required_coverage_minor
    INTO protection_type, required_coverage
    FROM circle_protection_policies policy
    WHERE policy.circle_id = NEW.id;

    IF protection_type IS NULL THEN
      RAISE EXCEPTION 'Protected circle % has no protection policy', NEW.id;
    END IF;

    IF protection_type = 'reserve_backed' THEN
      SELECT reservation.remaining_minor, reservation.status
      INTO reserved_coverage, reservation_status
      FROM protection_reservations reservation
      WHERE reservation.circle_id = NEW.id;

      IF reservation_status IS DISTINCT FROM 'reserved' OR reserved_coverage < required_coverage THEN
        RAISE EXCEPTION 'Protected circle % cannot activate without sufficient reserved coverage', NEW.id;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER circle_activation_funding_guard
BEFORE UPDATE OF status ON circles
FOR EACH ROW EXECUTE FUNCTION enforce_circle_activation_funding();

CREATE INDEX protection_reservations_status_idx
  ON protection_reservations (status, currency);

COMMIT;
