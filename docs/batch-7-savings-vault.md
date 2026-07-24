# Batch 7: prepaid savings vault

## Purpose

The savings vault gives members a reusable token balance for scheduled contributions. It reduces the need to hold the exact wallet balance and allowance when a round becomes due, while keeping unused savings withdrawable.

## Collection order

For both the initial security deposit and each due round, a vault-enabled `SavingsCircle` collects in this order:

1. the member's available `SavingsVault` balance;
2. the member's direct token allowance to the circle; and
3. the security deposit already held by the circle.

Every round remains atomic. If any member lacks enough combined coverage, the entire transaction reverts, including earlier vault pulls in that transaction.

## Authorization boundary

- A vault accepts pulls only from addresses marked as circles by its immutable factory.
- The factory deploys the circle implementation itself; callers cannot register arbitrary contracts.
- The factory accepts a vault only when its immutable token and factory match the new circle.
- Passing the zero address creates a wallet-only circle with the original behavior.
- Members can withdraw an unspent vault balance at any time. A vault balance is not reserved for future rounds.

## Testnet deployment

`pnpm deploy:giwa` deploys `MockUSDC`, `SavingsCircleFactory`, `SavingsVault`, and the contribution receipt registry. When `GIWA_CIRCLE_MEMBERS` contains at least two unique addresses, it also creates a vault-enabled test circle and prints the circle and vault addresses.

This code is pre-audit and GIWA Sepolia only. Do not use it to custody real funds.
