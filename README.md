# The Circle

The Circle is a trust-minimized rotating savings protocol for fixed groups. Members agree on a contribution, schedule, and payout order; a smart contract collects each round and pays the scheduled recipient.

## Batch 1: protocol core

This repository currently implements the smallest complete on-chain cycle:

- fixed membership and payout order;
- one ERC-20 contribution token, intended to be USDC;
- one-contribution security deposit per member;
- activation only after every deposit is funded;
- permissionless round processing after each deadline;
- allowance-based contribution pulls;
- automatic deposit coverage for one missed contribution;
- automatic payout to the scheduled recipient;
- public events and missed-payment counts;
- unused deposit withdrawals after completion; and
- safe pre-activation cancellation and refunds.

The factory discovers deployed circles but cannot move or redirect member funds. A coordinator can cancel only before activation.

## Local development

```bash
npm install
npm test
npm run build
```

## Explicit limitations

This is pre-audit MVP code and must not hold real funds yet.

- A one-round deposit guarantees only one missed contribution. A second uncovered miss stops processing until the member restores their allowance or balance.
- ERC-20 transactions cannot execute themselves. A keeper, relayer, app backend, or any external caller must trigger a due round.
- Membership and payout order cannot change after deployment.
- There is no identity, Sybil resistance, private transaction data, dispute process, fiat conversion, lending, yield, fee, upgrade mechanism, or emergency governance.
- A public chain exposes member addresses, contribution amounts, payout order, and payment behavior.

## Proposed batches

1. **Protocol core** — current batch.
2. **Web MVP** — wallet connection, create/join flows, approvals, circle dashboard, and round execution.
3. **Operations** — relayer/keeper, notifications, event indexer, monitoring, and GIWA testnet deployment.
4. **Trust layer** — identity attestations, invitations, reputation, privacy decisions, and recovery policies.
5. **Commercial layer** — organization accounts, partner APIs, fiat rails, fee policy, and compliance boundaries.

Each batch should pass its own tests and security review before the next layer depends on it.

## Batch 2: fiat-first web MVP

The responsive Next.js application in `apps/web` now demonstrates:

- a savings dashboard and active-circle view;
- circle creation and member invitations;
- bank transfer, debit card, mobile money, and wallet contribution choices;
- local-currency quotes, fee disclosure, and settlement estimates;
- sandbox bank-transfer instructions;
- provider-neutral quote and payment-session APIs; and
- a raw-body, signed webhook boundary.

Run it locally with:

```bash
pnpm install
pnpm web:dev
```

The fiat APIs use the `demo` provider and must not receive real money. GIWA is currently testnet-only, so production settlement remains disabled. See `docs/fiat-architecture.md` for the intended regulated-provider and embedded-account flow.

## Batch 3: guided account and settlement sandbox

Batch 3 adds a detailed, plain-language product layer:

- four-step guided onboarding;
- a cookie-scoped demonstration account and protected-account representation;
- activity history, notifications, settings, and help routes;
- an idempotent in-process settlement state machine;
- simulated sponsored transaction requests;
- detailed settlement progress after a sandbox bank payment; and
- guarded GIWA Sepolia deployment configuration.

These features remain intentionally simulated where external identity, database, wallet, payment, or relayer infrastructure would otherwise be required. See `docs/batch-3-architecture.md` for the production replacement plan.

## Batch 4: adoption and trust-status layer

Batch 4 makes the product useful before a group is ready to move money through the platform:

- guided creation for new circles and import for existing groups;
- explicit free Tracker and Protected circle modes;
- server-validated organizer and member roles;
- member payment matrices with `reported`, `confirmed`, and `verified` trust states;
- payout calendars and agreed payout-order previews;
- scheduled reminder previews and organizer-only reminder actions;
- invitation links and scannable QR codes;
- rule-preview joining before membership is recorded; and
- amount, membership, and circle-mode validation throughout the fiat settlement APIs.

Tracker circles never describe an off-platform payment as provider verified. Protected payments remain sandbox simulations and must not receive real money. See `docs/batch-4-adoption-layer.md` for the state model, authorization rules, and production replacements.

## Batch 5: GIWA Sepolia receipts

Batch 5 adds the first real network boundary while keeping all payment funds simulated:

- a non-custodial `CircleContributionRegistry` contract;
- one-time hashed settlement proofs with an authorized writer allowlist;
- a chain-ID guarded GIWA Sepolia deployment script;
- authenticated, server-validated contribution submission;
- explicit unavailable, unconfigured, and unfunded relayer states; and
- confirmed block and explorer receipts in the contribution interface.

No personal or banking data is submitted. Amount and currency are public, the registry moves no funds, and GIWA Sepolia assets have no monetary value. See `docs/batch-5-giwa-testnet.md` for the trust boundary, deployment runbook, and testnet limitations.

## Batch 6: production foundation (started)

The first durable-backend slice now includes a Postgres migration for accounts, circles, rounds, idempotent settlements, GIWA receipts, and audit records, plus a secret-safe `/api/health` readiness endpoint. The running product intentionally remains on its in-memory sandbox adapter until a reviewed database and authentication provider are configured. See `docs/batch-6-production-foundation.md` for the migration sequence and invariants.
