# Fiat-first settlement architecture

Batch 2 treats blockchain as settlement infrastructure, not as a prerequisite for membership.

## Customer experience

A member signs in with a conventional identity method and receives a user-controlled embedded account. They can choose:

- bank transfer;
- debit card;
- mobile money, where supported by the launch market; or
- direct USDC from an external wallet.

The first three options present amounts, fees, and expected settlement in local currency. Wallet addresses, gas, approvals, and network switching should not appear in the ordinary fiat flow.

## Production money movement

1. The app requests a quote from a regulated fiat-to-stablecoin provider.
2. The provider performs its required identity, sanctions, fraud, and payment checks.
3. The member pays the provider through the selected local rail.
4. The provider converts the payment into the supported settlement asset.
5. Settlement reaches the member's user-controlled embedded account.
6. A sponsored transaction approves the circle and funds the contribution from that account.
7. A signed provider webhook and an on-chain event are reconciled before the app marks the contribution complete.

The Circle application must not mark a contribution paid merely because a checkout page redirected successfully.

## Why the embedded account matters

The Batch 1 contract pulls contributions from each member address. A non-crypto member therefore still needs a blockchain account, but it can be created and controlled through familiar authentication rather than a seed phrase. This preserves per-member ownership and avoids placing pooled customer money in an ordinary platform wallet.

Before choosing an embedded-wallet provider, confirm:

- legal ownership and recovery model;
- exportability and vendor portability;
- passkey, phone, and email recovery controls;
- transaction policy and spending limits;
- gas sponsorship on GIWA;
- sanctions and geographic restrictions; and
- whether the provider or The Circle is considered the custodian in each launch market.

## Provider boundary in Batch 2

The web application depends on a small `FiatPaymentProvider` interface instead of a live vendor SDK. The included demo adapter:

- returns local-currency quotes;
- demonstrates method-dependent fees and settlement estimates;
- generates non-payable sandbox bank instructions;
- validates API inputs; and
- exposes a raw-body, HMAC-verified webhook endpoint.

It deliberately does not store payment events, submit transactions, or connect real money.

## Production controls required before real funds

- Select one launch country and obtain jurisdiction-specific legal advice.
- Complete provider commercial onboarding and verify support for the required fiat rail, asset, destination network, and customer type.
- Add authenticated users, persistent payment intents, unique provider event IDs, and idempotent webhook processing.
- Reconcile provider settlement, embedded-account receipt, and on-chain contribution as three separate states.
- Add screening, transaction limits, fraud rules, refund handling, chargeback handling, customer support, and suspicious-activity escalation.
- Use a production GIWA RPC and a mainnet settlement asset only after GIWA mainnet and its asset contracts are officially available.
- Obtain an independent smart-contract audit before accepting value.

## Batch 3 handoff

Batch 3 should add persistent accounts and circles, an embedded-wallet sandbox, contract deployment on GIWA Sepolia, gas sponsorship, event indexing, and an idempotent settlement state machine. A live fiat provider must remain disabled until a launch market and compliance owner are chosen.
