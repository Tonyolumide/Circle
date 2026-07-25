BEGIN;

ALTER TABLE accounts
  ADD COLUMN identity_assurance_level text NOT NULL DEFAULT 'unverified'
    CHECK (identity_assurance_level IN ('unverified', 'basic', 'enhanced')),
  ADD COLUMN restricted_at timestamptz,
  ADD COLUMN restriction_reason text;

CREATE TABLE account_recovery_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id),
  status text NOT NULL CHECK (status IN ('requested', 'cooling_off', 'approved', 'rejected', 'cancelled')),
  requested_factor_hashes jsonb NOT NULL,
  risk_signals jsonb NOT NULL DEFAULT '{}'::jsonb,
  reviewer_account_id uuid REFERENCES accounts(id),
  decision_reason text,
  requested_at timestamptz NOT NULL DEFAULT now(),
  cooling_off_until timestamptz NOT NULL,
  decided_at timestamptz,
  CHECK (status NOT IN ('approved', 'rejected') OR (reviewer_account_id IS NOT NULL AND decided_at IS NOT NULL))
);

CREATE TABLE payment_mandates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id),
  provider text NOT NULL,
  provider_mandate_reference text NOT NULL,
  currency text NOT NULL CHECK (char_length(currency) = 3),
  maximum_amount_minor bigint NOT NULL CHECK (maximum_amount_minor > 0),
  status text NOT NULL CHECK (status IN ('pending', 'active', 'paused', 'revoked', 'expired')),
  consent_version text NOT NULL,
  consented_at timestamptz NOT NULL,
  revoked_at timestamptz,
  UNIQUE (provider, provider_mandate_reference)
);

CREATE TABLE recurring_payment_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mandate_id uuid NOT NULL REFERENCES payment_mandates(id),
  circle_id uuid NOT NULL REFERENCES circles(id),
  member_id uuid NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  cadence text NOT NULL CHECK (cadence IN ('weekly', 'fortnightly', 'monthly')),
  next_attempt_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('active', 'paused', 'completed', 'cancelled')),
  retry_count integer NOT NULL DEFAULT 0 CHECK (retry_count BETWEEN 0 AND 3),
  FOREIGN KEY (member_id, circle_id) REFERENCES circle_members(id, circle_id),
  UNIQUE (circle_id, member_id)
);

CREATE TABLE support_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid REFERENCES accounts(id),
  circle_id uuid REFERENCES circles(id),
  category text NOT NULL CHECK (category IN ('identity', 'recovery', 'payment', 'payout', 'deposit', 'reputation', 'dispute', 'other')),
  priority text NOT NULL CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  status text NOT NULL CHECK (status IN ('open', 'investigating', 'waiting_customer', 'waiting_partner', 'resolved', 'closed')),
  assigned_account_id uuid REFERENCES accounts(id),
  summary text NOT NULL,
  resolution text,
  service_due_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE TABLE support_case_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  case_id uuid NOT NULL REFERENCES support_cases(id),
  actor_account_id uuid REFERENCES accounts(id),
  event_type text NOT NULL,
  note text,
  evidence_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  severity text NOT NULL CHECK (severity IN ('sev1', 'sev2', 'sev3', 'sev4')),
  status text NOT NULL CHECK (status IN ('declared', 'contained', 'monitoring', 'resolved', 'reviewed')),
  title text NOT NULL,
  commander_account_id uuid NOT NULL REFERENCES accounts(id),
  customer_impact text NOT NULL,
  affected_services text[] NOT NULL,
  started_at timestamptz NOT NULL,
  contained_at timestamptz,
  resolved_at timestamptz,
  postmortem_due_at timestamptz NOT NULL
);

CREATE TABLE incident_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  incident_id uuid NOT NULL REFERENCES incidents(id),
  actor_account_id uuid REFERENCES accounts(id),
  status text NOT NULL,
  note text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reputation_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id),
  evidence_type text NOT NULL CHECK (evidence_type IN ('cycle_completed', 'contribution_on_time', 'contribution_missed', 'organizer_completed', 'recovery_opened', 'recovery_resolved', 'dispute')),
  source_type text NOT NULL CHECK (source_type IN ('tracker_reported', 'provider_verified', 'onchain_verified')),
  source_reference text NOT NULL,
  amount_minor bigint,
  currency text,
  occurred_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  supersedes_evidence_id uuid REFERENCES reputation_evidence(id),
  UNIQUE (evidence_type, source_type, source_reference)
);

CREATE TABLE reputation_disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id),
  evidence_id uuid REFERENCES reputation_evidence(id),
  reason text NOT NULL,
  status text NOT NULL CHECK (status IN ('submitted', 'investigating', 'corrected', 'upheld', 'withdrawn')),
  assigned_account_id uuid REFERENCES accounts(id),
  decision_reason text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);

CREATE TABLE growth_attribution_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL CHECK (event_type IN ('circle_completed', 'repeat_circle_created', 'organizer_referred', 'referred_organizer_activated')),
  actor_account_id uuid NOT NULL REFERENCES accounts(id),
  referring_account_id uuid REFERENCES accounts(id),
  source_circle_id uuid REFERENCES circles(id),
  target_circle_id uuid REFERENCES circles(id),
  idempotency_key text NOT NULL UNIQUE,
  occurred_at timestamptz NOT NULL
);

CREATE INDEX recovery_cases_queue_idx ON account_recovery_cases(status, cooling_off_until);
CREATE INDEX recurring_payments_due_idx ON recurring_payment_schedules(status, next_attempt_at);
CREATE INDEX support_cases_queue_idx ON support_cases(status, priority, service_due_at);
CREATE INDEX incident_status_idx ON incidents(status, severity);
CREATE INDEX reputation_evidence_account_idx ON reputation_evidence(account_id, occurred_at);
CREATE INDEX reputation_disputes_queue_idx ON reputation_disputes(status, submitted_at);
CREATE INDEX growth_events_type_time_idx ON growth_attribution_events(event_type, occurred_at);

COMMIT;
