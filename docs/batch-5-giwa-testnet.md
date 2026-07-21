# Batch 5: GIWA Sepolia contribution receipts

Batch 5 connects a settled Protected-circle contribution to GIWA Sepolia. Fiat collection remains a sandbox simulation. The chain record is an optional, independently viewable receipt; it does not custody money, trigger a payout, or prove that a real bank payment happened.

## What is written on-chain

`CircleContributionRegistry` emits one `ContributionRecorded` event per provider settlement. It stores:

- hashes of the internal circle ID, member ID, currency, and provider event ID;
- the circle round and contribution amount in minor currency units;
- the authorized writer address and block timestamp.

Names, email addresses, phone numbers, bank details, payment references, invite codes, and raw internal IDs are never submitted. Amount and currency are public, so the production privacy model still needs product and legal review.

The registry holds no user funds. An owner can rotate its writer allowlist, and a hashed settlement reference can only be recorded once.

## Request boundary

1. The authenticated member completes the existing sandbox settlement flow.
2. The browser submits only that settlement's ID to `/api/transactions/sponsor`.
3. The server reloads the settlement and membership from its own store. It does not trust circle, member, amount, round, or currency supplied by the browser.
4. A dedicated testnet relayer writes the proof and waits for one standard-block confirmation.
5. The receipt, block number, contract, and explorer URL are attached to the settlement and shown in the UI.

The route reports separate states for an unreachable RPC, missing configuration, an unfunded writer, or a failed transaction. It never fabricates a transaction hash.

## Deploy to GIWA Sepolia

Use dedicated testnet-only deployer and relayer wallets. Fund both with GIWA Sepolia test ETH, then set environment variables in the PowerShell session that runs Hardhat:

```powershell
$env:GIWA_RPC_URL="https://sepolia-rpc.giwa.io"
$env:GIWA_DEPLOYER_PRIVATE_KEY="0x..."
$env:GIWA_RELAYER_ADDRESS="0x..."
pnpm deploy:giwa
```

The command refuses any chain other than `91342` and prints the registry address. Copy `apps/web/.env.example` to `apps/web/.env.local`, then add the printed registry address and the matching relayer private key:

```text
GIWA_RPC_URL=https://sepolia-rpc.giwa.io
GIWA_CONTRIBUTION_REGISTRY_ADDRESS=0x...
GIWA_RELAYER_PRIVATE_KEY=0x...
```

Restart the web app after changing environment variables. Private keys must stay server-side and must never use a `NEXT_PUBLIC_` prefix.

## Testnet limitations

GIWA Sepolia test ETH has no monetary value. The network and its data may be reset, reorganized, unavailable, or rate limited. Standard blocks are used as the confirmation boundary; a preconfirmation is not treated as final. Production needs a managed RPC, persistent database, job queue, nonce management, transaction replacement, monitoring, key management or account abstraction, and a reconciliation process.
