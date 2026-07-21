# Batch 6: production foundation

Batch 6 replaces process-local demonstration state with durable, auditable infrastructure. It does not enable real-money operation by itself.

## First slice included

- `database/migrations/001_production_foundation.sql` defines accounts, authentication identities, circles, memberships, rounds, settlements, settlement events, GIWA receipts, idempotency keys, and audit records.
- `/api/health` reports configuration readiness without returning secrets or attempting external transactions.
- Database and service configuration is read lazily at request time so missing deployment variables cannot break `next build`.
- The existing sandbox store remains the active adapter until a reviewed Postgres connection is supplied and the repository migration is implemented.

## Persistence rules

1. Provider event IDs are unique per provider and must be processed idempotently.
2. Money is stored in integer minor units; floating-point values are not persisted.
3. Provider payloads are represented by cryptographic hashes, not raw bank or identity data.
4. Settlement events and audit records are append-only.
5. A GIWA transaction references one settled contribution and cannot replace the financial ledger.
6. Application authorization is always rechecked in the server route or server component; proxy rules are not an authorization boundary.

## Next implementation slice

1. Select a managed Postgres environment and create separate development and preview databases.
2. Add a lazy database client and repository adapter behind the existing domain functions.
3. Migrate account creation, circle creation, joining, and settlement idempotency first.
4. Replace the demonstration cookie with an OTP-capable identity provider and database-backed sessions.
5. Add a double-entry ledger before connecting any live payment provider.
6. Run migration, rollback, authorization, and webhook replay tests before a closed testnet pilot.

## Environment

```text
DATABASE_URL=postgresql://...
AUTH_SECRET=use-a-long-random-server-only-value
PAYMENT_PROVIDER=demo
```

Do not put these values behind a `NEXT_PUBLIC_` prefix. The health route exposes only configuration booleans and product mode, never credentials.
