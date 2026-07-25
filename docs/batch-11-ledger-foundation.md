# Batch 11: double-entry ledger foundation

## Purpose

Batch 11 replaces mutable wallet arithmetic with immutable, balanced journal
transactions. The sandbox still uses in-process and D1 JSON persistence, but
every money-facing action now posts debits and credits before the product state
changes.

The production schema is in
`database/migrations/002_double_entry_ledger.sql`. Applying that migration does
not by itself make the product ready for real money.

## Financial invariants

1. Every transaction has at least two postings.
2. Debits equal credits independently for every currency.
3. Posted entries are immutable; corrections use a reversal.
4. Idempotency keys prevent webhook, payout, claim, refund, and reward replay.
5. Ledger accounts contain one currency and one purpose.
6. Available balance is derived from posted balance minus active holds.
7. Operational state references financial transactions; it never substitutes
   for them.
8. Provider, safeguarding, embedded-wallet, and on-chain asset balances must be
   reconciled against the ledger.

## Migrated sandbox flows

- Wallet deposits and withdrawals
- Currency swaps, with balanced legs in each currency
- Security-deposit funding and refund
- Wallet and provider-funded circle contributions
- Security-deposit claims
- Reserve-backed protection claims
- Round payouts
- Completion-reward budget funding and payout

`walletBalances` remains only as a compatibility projection for the current UI.
It is recalculated from the journal and is no longer authoritative.

## Production tables

- `ledger_accounts`
- `ledger_transactions`
- `ledger_postings`
- `ledger_holds`
- `ledger_balance_snapshots`
- `reconciliation_records`
- `ledger_account_balances` view

Database triggers reject posting/account currency mismatches, changes to
postings, invalid transaction-state changes, transactions without entries, and
unbalanced posting sets.

## Accounting boundaries

Customer available balances, security deposits, circle pots, unclaimed payouts,
protocol fees, reward budgets, protection capital, recoveries, provider
clearing, and on-chain assets must use separate accounts. Protocol revenue
cannot be treated as protection capital, and member deposits cannot be treated
as revenue.

The GIWA receipt is evidence linked to a settlement and ledger transaction. It
does not define the customer balance.

## Still required before real money

- Transactional Postgres deployment and migration rehearsal
- A reviewed chart of accounts for the launch entity and jurisdiction
- Provider-specific clearing and safeguarding accounts
- Automated statement and on-chain reconciliation jobs
- Dual approval for adjustments and sensitive reversals
- Period close, financial reporting, backup, restore, and disaster recovery
- External accounting, safeguarding, tax, audit, and regulatory review
- Load, concurrency, deadlock, webhook replay, and rollback testing

The health endpoint must continue to report `readyForRealMoney: false` until
those controls and the payment/identity/compliance operating model exist.
