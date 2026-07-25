# Batch 10: payout protection foundation

## Purpose

Batch 10 makes the protection promise explicit. A circle is either **Member
Protected**, where funded member deposits are the only automatic cover, or
**Payout Guaranteed**, where a named and reserved protection balance may cover
an eligible shortfall.

The current implementation is a sandbox state machine. It does not hold reserve
capital or make a real financial guarantee.

## Member Protected

- Every member funds one refundable contribution as security.
- The first eligible missed contribution consumes that member's deposit.
- A later uncovered miss pauses the circle before an underfunded payout.
- There is no external guarantor.
- The join, creation, and workspace screens say plainly that payout is not
  guaranteed.

## Payout Guaranteed sandbox

- Coverage must be reserved before it can be used.
- A claim is unique to one circle member and round.
- Replaying the same claim cannot reduce coverage twice.
- A paid claim creates a recovery-due record for the member who missed payment.
- Coverage is released when the circle completes.
- Exhausted coverage pauses safely rather than sending a partial payout.

## Production boundary

Before this mode can use real money, the product needs a legally identified
guarantor, ring-fenced reserve accounting, underwriting rules, coverage limits,
claims operations, recoveries, complaints, safeguarding analysis, and
jurisdiction-specific regulatory approval. Protocol fee revenue must remain
separate from restricted protection funds.

## Next slice

1. Add organizer and operations views for arrears, claims, recoveries, and
   coverage at risk.
2. Add versioned member acceptance of the exact protection policy.
3. Add retry and grace-period events before a claim can be filed.
4. Add position eligibility so early payout slots are earned or underwritten.
5. Design a separate on-chain protection interface only after the operating and
   legal model is validated.
