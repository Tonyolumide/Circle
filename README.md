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

## Batch 6: durable hosted sandbox

The web app can now run as a Vinext Cloudflare Worker with a Sites-managed D1 database. Its sandbox account, wallet balances, circles, settlements, activities, and notifications survive worker restarts. Private hosted deployments use the authenticated visitor identity forwarded by Sites; local development keeps the cookie-based demo account. The secret-safe `/api/health` endpoint still reports `readyForRealMoney: false`.

This is durable demo storage, not a production ledger. Real-money launch still requires a normalized transactional ledger, regulated payment and custody partners, identity/compliance controls, reconciliation, dispute operations, monitoring, and independent contract/security review. See `docs/batch-6-production-foundation.md` for the production migration sequence and invariants.

## Batch 8: protected-circle lifecycle

New circles use one clear Protected standard. When every member has made the current contribution, the sandbox pays the scheduled wallet recipient and opens the next round. When the last round settles, it automatically:

- returns every unused security deposit to the member’s in-app wallet;
- marks the complete payout calendar as paid; and
- adds a 2% completion reward to the final payout position from a simulated Circle reward pool.

The lifecycle and rendered-worker smoke tests run with:

```bash
pnpm --dir apps/web test
```

The 2% reward is a sandbox incentive, not investment yield or a promise of return.

## Direct wallet protocol bridge

The Crypto wallet payment option now bypasses the fiat demo and talks directly to a deployed `SavingsCircle` through an injected browser wallet. It reads live membership and round state, switches to GIWA Sepolia, approves one fixed cycle of token spending, calls `fundDeposit()` from the member wallet, and exposes permissionless `processRound()` when due. No server signer or contribution-receipt relayer participates in these calls.

Set `GIWA_CIRCLE_MEMBERS` before `pnpm deploy:giwa` to deploy an optional test circle and mint enough test `MockUSDC` to each configured member. Copy the printed `NEXT_PUBLIC_GIWA_SAVINGS_CIRCLE_ADDRESS` into `apps/web/.env.local` and restart the web app. See `docs/wallet-protocol-bridge.md` for the flow and current synchronization boundary.

## Batch 7: prepaid savings vault

`SavingsVault` lets a member preload the circle token and withdraw any unused balance at any time. A compatible circle draws from that balance first, then falls back to the member's direct wallet allowance and finally the circle's security deposit. Only circles created by the vault's configured factory can pull, and the factory rejects vaults configured for a different token or factory.

The authenticated `/wallet` page provides wallet connection, GIWA network switching, live wallet and vault balances, vault deposits, and withdrawals. The header and mobile navigation both link to it, while the existing direct `SavingsCircle` route remains available from the crypto payment option.

The GIWA deployment creates a vault and connects the optional test circle to it, then prints the browser-safe addresses needed by the wallet UI. This remains unaudited testnet code and must not hold assets with real monetary value.
