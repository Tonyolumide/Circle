# Batch 9: position-based protocol fee

## Purpose

Every round pays out at 100% of the pot except for a protocol fee, set once at
factory deployment and inherited by every circle it creates. No circle creator
can configure their own rate — `createCircle` has no fee parameter at all.

## Why the fee declines by position, instead of a flat rate

The member paid out first in a circle receives an effective interest-free
advance from every member paid later. The member paid out last has done
nothing but save — nobody advanced them anything. A flat fee charges both of
them the same rate for structurally different value received. This protocol
instead charges a declining rate: the maximum configured rate at the first
payout, falling linearly to zero at the last payout.

This mirrors the fee shape used by MoneyFellows, the largest ROSCA-style
fintech operating at scale, which charges a fee that starts around 16% for the
earliest slot and declines to 0% for the last.

## The formula

For a circle with `count` members, at zero-indexed payout round `round`:

```
fee(round) = pot * maxFeeBps * (count - 1 - round) / (10000 * (count - 1))
```

- `round = 0` (first payout): fee = `pot * maxFeeBps / 10000` — the full configured rate.
- `round = count - 1` (last payout): fee = `0` — no fee at all.
- Every round in between: linear interpolation between the two.

`maxFeeBps` is capped at `MAX_FEE_BPS = 500` (5.00%) in both `SavingsCircle`
and `SavingsCircleFactory`, enforced at deployment — it cannot be raised later
without deploying an entirely new factory.

## Authorization boundary

- The factory's `treasury` and `maxFeeBps` are set once, in its constructor,
  and passed to every circle it creates. There is no setter.
- A nonzero fee requires a real treasury address; the factory refuses to
  deploy otherwise.
- Passing `maxFeeBps = 0` (and `treasury = address(0)`) reproduces the
  original fee-free behavior exactly — every existing test that doesn't care
  about the fee deploys the factory this way.

## Disclosure before a member commits

Two view functions exist purely so a UI can show the real cost before someone
joins or a round runs, rather than surprising them at payout:

- `currentPotPreview()` — the gross pot, fee, and net payout for the round
  that's currently due.
- `previewFeeForRound(uint256 round)` — the same, for any round in the
  circle, so a prospective member can see the whole fee schedule up front,
  not just whichever slot they'd be assigned.

## What's explicitly not built yet

- The fee curve is linear only. A curve shaped differently (e.g. matching
  MoneyFellows' non-linear decline more closely) would need a different
  formula, not a configuration knob — by design, nothing about the fee is
  configurable per circle.
- There's no mechanism yet for the protocol to earn anything beyond this fee
  (no float income, no cross-sell layer) — the contracts are non-custodial by
  design, and deliberately give up float income as a trade-off for that.
