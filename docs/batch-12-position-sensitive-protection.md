# Batch 12: position-sensitive protection funding

## What changed

Protected circles no longer ask every member for the same deposit. The refundable deposit follows payout risk:

- the earliest 20% of payout positions fund three contributions;
- the middle positions fund two contributions;
- the final 20% fund one contribution.

The amount and unused remainder are stored per member. Each eligible missed payment consumes one contribution from that member’s remaining deposit. Unused protection money is returned when the circle completes.

## Activation gate

A Protected circle remains `forming` until every place is filled and every member has funded their exact required deposit. A reserve-backed circle has one additional condition: coverage for at least one complete round must be reserved before activation.

The sandbox enforces this in its state transition function. Migration `003_position_sensitive_protection.sql` adds equivalent persisted fields, reservation records, and a database trigger that rejects an underfunded activation.

## Fee money is not protection money

Protocol fees and protection capital have different owners, purposes, and permitted uses:

- protocol fees belong to a treasury/revenue account;
- reserved protection belongs to a dedicated protection-reserve account;
- claims may debit only the reserved protection account;
- rewards use a separate treasury reward-budget account.

Both the application ledger and the database migration reject accounts that misclassify these funds. A fee balance therefore cannot be presented as payout coverage, and reserved coverage cannot silently become operating revenue.

## Trust boundary

The reserve is still sandbox-funded. Production use requires a real safeguarded or trust account, provider reconciliation, enforceable reservation and release controls, underwriting rules, claims operations, recovery handling, independent audit evidence, and jurisdiction-specific regulatory approval. The activation gate proves the product workflow; it does not itself make the guarantee real.
