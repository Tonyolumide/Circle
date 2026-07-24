# Batch 3 architecture

Batch 3 makes the product easier to understand and establishes the software boundaries needed for authentication, embedded accounts, fiat settlement, sponsored transactions, and GIWA Sepolia deployment.

## What is real in this batch

- Next.js routes, validation, and UI flows.
- A cookie-scoped demonstration account.
- A process-persistent sandbox store for accounts, activities, notifications, and settlements.
- Idempotent settlement handling keyed by provider event ID.
- A sponsored-transaction request boundary.
- GIWA Sepolia chain configuration and a guarded factory deployment script.
- Detailed desktop and mobile interfaces for onboarding, activity, notifications, settings, help, and settlement progress.

## What remains simulated

- The cookie is a sandbox selector, not secure authentication.
- The protected account address is deterministic display data and has no signing key.
- Identity verification is demonstration status, not KYC.
- Payment settlement does not move money.
- Sponsored transaction hashes are simulated.
- The in-process store resets when the application server restarts.

## Production replacements

### Authentication

Replace `/api/auth/demo` and `circle_demo_account` with a production identity service such as Clerk, Descope, or Auth0. Re-check authorization inside every Server Component and Route Handler; do not rely only on request middleware.

### Persistent storage

Replace `sandbox-store.ts` with a transactional database. At minimum, persist users, circles, memberships, payment intents, provider events, settlement steps, sponsored-transaction requests, on-chain events, notifications, and an immutable audit log.

Every external event needs a unique provider ID and a database uniqueness constraint. Idempotency cannot rely on an in-memory map in production.

### Embedded accounts

Select a provider only after confirming ownership, recovery, exportability, supported countries, GIWA support, gas sponsorship, transaction policies, and custody classification. Account creation, recovery, and signing must be performed through the provider; The Circle should never invent or store a user's private key.

### Settlement state machine

Production settlement should progress independently through:

1. `payment_created`
2. `fiat_pending`
3. `fiat_confirmed`
4. `conversion_pending`
5. `account_funded`
6. `contribution_submitted`
7. `onchain_confirmed`
8. `reconciled`

Failures and reversals must be explicit states. A successful redirect or provider webhook alone is not proof of an on-chain contribution.

### GIWA deployment

The deployment script refuses any network whose chain ID is not `91342`. Use a dedicated, low-value testnet key and obtain test ETH through GIWA's documented faucet. Do not deploy real-value assets or market the testnet as production.

## Next production batch

Batch 4 should select the launch country and vendors, provision authentication and a database, integrate a real embedded-account sandbox, deploy the contracts to GIWA Sepolia, add an event indexer and relayer, and replace the simulated settlement path with provider sandbox webhooks and database-backed reconciliation.
