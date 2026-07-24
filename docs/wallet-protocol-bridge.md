# Direct wallet protocol bridge

The web app now has two explicit contribution routes instead of presenting the wallet as a cosmetic payment choice.

## Fiat route

Bank transfer, debit card, and mobile money continue through the provider-neutral sandbox APIs. Their optional GIWA action writes a hashed, non-custodial receipt through the server relayer.

## Direct wallet route

Selecting Crypto wallet renders a client-only `ethers` flow:

1. Connect an injected browser wallet.
2. Switch or add GIWA Sepolia, chain ID `91342`.
3. Read the configured `SavingsCircle` and its ERC-20 token directly.
4. Confirm that the connected wallet is a fixed contract member.
5. Approve an allowance capped to the security deposit plus every contribution in the fixed cycle.
6. Call `SavingsCircle.fundDeposit()` from the member signer.
7. When the active round is due, allow any connected wallet to call `processRound()`.
8. Wait for one confirmation and link the resulting transaction to the GIWA explorer.

The caller cannot select the recipient, contribution amount, or payout order. Those values come from the immutable contract configuration.

## Configuration

The browser requires one public deployment value:

```text
NEXT_PUBLIC_GIWA_CHAIN_ID=91342
NEXT_PUBLIC_GIWA_SAVINGS_CIRCLE_ADDRESS=0x...
```

For a GIWA Sepolia test deployment, configure at least two real test wallet addresses before running `pnpm deploy:giwa`:

```text
GIWA_CIRCLE_MEMBERS=0x_member_one,0x_member_two
GIWA_CIRCLE_CONTRIBUTION_MINOR=100000000
GIWA_CIRCLE_ROUND_DURATION_SECONDS=604800
GIWA_CIRCLE_FUNDING_PERIOD_SECONDS=259200
```

The deployment script mints test-only `MockUSDC` sufficient for one deposit and every round to each configured member. These assets have no monetary value.

## Current boundary

The wallet panel reads live contract state, but a successful `DepositFunded` or `RoundProcessed` event does not yet update the fiat sandbox's member matrix. The next integration step is an event indexer that maps deployed contract members and rounds to durable database records. Until that exists, the wallet panel is the source of truth for direct contract activity and the provider-verification column is the source of truth only for the fiat sandbox.
