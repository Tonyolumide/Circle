BEGIN;

CREATE TABLE accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 80),
  email text NOT NULL,
  phone text,
  country_code text NOT NULL CHECK (char_length(country_code) = 2),
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'restricted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX accounts_email_unique ON accounts (lower(email));

CREATE TABLE auth_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  provider text NOT NULL,
  provider_subject text NOT NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_subject)
);

CREATE TABLE circles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_account_id uuid NOT NULL REFERENCES accounts(id),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
  tradition_label text NOT NULL DEFAULT 'Rotating savings circle',
  mode text NOT NULL CHECK (mode IN ('tracker', 'protected')),
  contribution_minor bigint NOT NULL CHECK (contribution_minor > 0),
  currency text NOT NULL CHECK (char_length(currency) = 3),
  cadence text NOT NULL CHECK (cadence IN ('weekly', 'fortnightly', 'monthly')),
  current_round integer NOT NULL DEFAULT 1 CHECK (current_round > 0),
  next_due_at timestamptz NOT NULL,
  invite_code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'forming' CHECK (status IN ('forming', 'active', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE circle_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  account_id uuid REFERENCES accounts(id),
  invited_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('organizer', 'member')),
  payout_position integer NOT NULL CHECK (payout_position > 0),
  preferred_payment_rail text NOT NULL CHECK (preferred_payment_rail IN ('bank', 'card', 'mobile_money', 'cash', 'wallet')),
  joined_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, circle_id),
  UNIQUE (circle_id, payout_position)
);

CREATE UNIQUE INDEX circle_members_account_unique
  ON circle_members (circle_id, account_id)
  WHERE account_id IS NOT NULL;

CREATE TABLE rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  round_number integer NOT NULL CHECK (round_number > 0),
  recipient_member_id uuid NOT NULL,
  due_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'collecting', 'ready', 'paid', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  FOREIGN KEY (recipient_member_id, circle_id) REFERENCES circle_members(id, circle_id),
  UNIQUE (id, circle_id),
  UNIQUE (circle_id, round_number)
);

CREATE TABLE settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  payment_session_id text NOT NULL,
  circle_id uuid NOT NULL REFERENCES circles(id),
  member_id uuid NOT NULL,
  round_id uuid NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL CHECK (char_length(currency) = 3),
  status text NOT NULL CHECK (status IN ('pending', 'settled', 'reversed', 'failed')),
  provider_payload_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  CHECK (status <> 'settled' OR settled_at IS NOT NULL),
  FOREIGN KEY (member_id, circle_id) REFERENCES circle_members(id, circle_id),
  FOREIGN KEY (round_id, circle_id) REFERENCES rounds(id, circle_id),
  UNIQUE (provider, provider_event_id),
  UNIQUE (provider, payment_session_id)
);

CREATE TABLE settlement_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  settlement_id uuid NOT NULL REFERENCES settlements(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  payload_hash text NOT NULL,
  occurred_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE giwa_contribution_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  settlement_id uuid NOT NULL UNIQUE REFERENCES settlements(id) ON DELETE RESTRICT,
  chain_id integer NOT NULL CHECK (chain_id = 91342),
  contract_address text NOT NULL,
  transaction_hash text NOT NULL UNIQUE,
  block_number bigint NOT NULL CHECK (block_number >= 0),
  status text NOT NULL CHECK (status IN ('submitted', 'confirmed', 'replaced', 'failed')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  CHECK (status <> 'confirmed' OR confirmed_at IS NOT NULL)
);

CREATE TABLE idempotency_keys (
  scope text NOT NULL,
  idempotency_key text NOT NULL,
  request_hash text NOT NULL,
  response_status integer,
  response_body jsonb,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (scope, idempotency_key)
);

CREATE TABLE audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_account_id uuid REFERENCES accounts(id),
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX circles_organizer_idx ON circles (organizer_account_id);
CREATE INDEX circle_members_account_idx ON circle_members (account_id);
CREATE INDEX rounds_due_idx ON rounds (status, due_at);
CREATE INDEX settlements_circle_round_idx ON settlements (circle_id, round_id);
CREATE INDEX settlement_events_settlement_idx ON settlement_events (settlement_id, occurred_at);
CREATE INDEX audit_log_entity_idx ON audit_log (entity_type, entity_id, occurred_at);

COMMIT;
