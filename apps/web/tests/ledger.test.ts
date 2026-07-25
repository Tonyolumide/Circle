import assert from "node:assert/strict";
import test from "node:test";
import {
  accountAvailableBalanceMinor,
  accountPostedBalanceMinor,
  createLedgerHold,
  createLedgerState,
  postLedgerTransaction,
  recordReconciliation,
  resolveLedgerHold,
  reverseLedgerTransaction,
  type PostingInput,
} from "../src/lib/ledger";

const userAccount: PostingInput["account"] = {
  id: "liability:user:test:available:GBP",
  ownerType: "user",
  ownerId: "test",
  accountType: "liability",
  purpose: "available",
  currency: "GBP",
  normalBalance: "credit",
};

const providerAccount: PostingInput["account"] = {
  id: "asset:provider:test:clearing:GBP",
  ownerType: "provider",
  ownerId: "test",
  accountType: "asset",
  purpose: "clearing",
  currency: "GBP",
  normalBalance: "debit",
};

test("rejects an unbalanced journal transaction", () => {
  const ledger = createLedgerState();
  assert.throws(
    () => postLedgerTransaction(ledger, {
      transactionType: "broken",
      idempotencyKey: "broken-1",
      postings: [
        { account: providerAccount, direction: "debit", amountMinor: BigInt(1000) },
        { account: userAccount, direction: "credit", amountMinor: BigInt(999) },
      ],
    }),
    /Unbalanced ledger transaction/,
  );
  assert.equal(ledger.transactions.size, 0);
  assert.equal(ledger.postings.length, 0);
});

test("posts once for an idempotency key and derives the available balance", () => {
  const ledger = createLedgerState();
  const input = {
    transactionType: "wallet_deposit",
    idempotencyKey: "provider:event:1",
    postings: [
      { account: providerAccount, direction: "debit" as const, amountMinor: BigInt(2500) },
      { account: userAccount, direction: "credit" as const, amountMinor: BigInt(2500) },
    ],
  };
  const posted = postLedgerTransaction(ledger, input);
  const replay = postLedgerTransaction(ledger, input);
  assert.equal(posted.idempotentReplay, false);
  assert.equal(replay.idempotentReplay, true);
  assert.equal(replay.transaction.id, posted.transaction.id);
  assert.equal(ledger.transactions.size, 1);
  assert.equal(ledger.postings.length, 2);
  assert.equal(accountPostedBalanceMinor(ledger, userAccount.id), BigInt(2500));
  assert.equal(accountAvailableBalanceMinor(ledger, userAccount.id), BigInt(2500));
});

test("holds reduce available balance and can be released once", () => {
  const ledger = createLedgerState();
  postLedgerTransaction(ledger, {
    transactionType: "wallet_deposit",
    idempotencyKey: "provider:event:hold",
    postings: [
      { account: providerAccount, direction: "debit", amountMinor: BigInt(5000) },
      { account: userAccount, direction: "credit", amountMinor: BigInt(5000) },
    ],
  });
  const created = createLedgerHold(ledger, {
    accountId: userAccount.id,
    amountMinor: BigInt(1200),
    purpose: "withdrawal",
    referenceType: "withdrawal",
    referenceId: "withdrawal-1",
  });
  const replay = createLedgerHold(ledger, {
    accountId: userAccount.id,
    amountMinor: BigInt(1200),
    purpose: "withdrawal",
    referenceType: "withdrawal",
    referenceId: "withdrawal-1",
  });
  assert.equal(replay.idempotentReplay, true);
  assert.equal(accountAvailableBalanceMinor(ledger, userAccount.id), BigInt(3800));
  resolveLedgerHold(ledger, created.hold.id, "released");
  assert.equal(accountAvailableBalanceMinor(ledger, userAccount.id), BigInt(5000));
  assert.throws(() => resolveLedgerHold(ledger, created.hold.id, "released"), /already resolved/);
});

test("reverses a posted transaction with equal and opposite entries", () => {
  const ledger = createLedgerState();
  const posted = postLedgerTransaction(ledger, {
    transactionType: "wallet_deposit",
    idempotencyKey: "provider:event:reverse",
    postings: [
      { account: providerAccount, direction: "debit", amountMinor: BigInt(7500) },
      { account: userAccount, direction: "credit", amountMinor: BigInt(7500) },
    ],
  });
  const reversed = reverseLedgerTransaction(ledger, posted.transaction.id, "reversal:provider:event:reverse");
  assert.equal(reversed.transaction.reversesTransactionId, posted.transaction.id);
  assert.equal(posted.transaction.status, "reversed");
  assert.equal(accountPostedBalanceMinor(ledger, userAccount.id), BigInt(0));
  assert.throws(
    () => reverseLedgerTransaction(ledger, posted.transaction.id, "another-reversal"),
    /already reversed/,
  );
});

test("reconciliation distinguishes matched and investigating balances", () => {
  const ledger = createLedgerState();
  const matched = recordReconciliation(ledger, {
    source: "sandbox-provider",
    currency: "GBP",
    expectedMinor: BigInt(10000),
    observedMinor: BigInt(10000),
  });
  const mismatch = recordReconciliation(ledger, {
    source: "sandbox-provider",
    currency: "GBP",
    expectedMinor: BigInt(10000),
    observedMinor: BigInt(9700),
  });
  assert.equal(matched.status, "matched");
  assert.equal(mismatch.status, "investigating");
  assert.equal(mismatch.differenceMinor, BigInt(-300));
});

test("rejects mixing protocol fee and protection reserve classifications", () => {
  const ledger = createLedgerState();
  const misclassifiedProtection = {
    ...userAccount,
    id: "liability:user:test:reserved-protection:GBP",
    purpose: "reserved-protection-capital",
  };
  assert.throws(() => postLedgerTransaction(ledger, {
    transactionType: "misclassified_protection",
    idempotencyKey: "classification:protection",
    postings: [
      { account: providerAccount, direction: "debit", amountMinor: BigInt(100) },
      { account: misclassifiedProtection, direction: "credit", amountMinor: BigInt(100) },
    ],
  }), /Protection money must be owned by a protection reserve account/);

  const misclassifiedFee = {
    ...userAccount,
    id: "liability:user:test:protocol-fee:GBP",
    purpose: "protocol-fee-revenue",
  };
  assert.throws(() => postLedgerTransaction(ledger, {
    transactionType: "misclassified_fee",
    idempotencyKey: "classification:fee",
    postings: [
      { account: providerAccount, direction: "debit", amountMinor: BigInt(100) },
      { account: misclassifiedFee, direction: "credit", amountMinor: BigInt(100) },
    ],
  }), /Protocol fee money must be owned by a treasury account/);
});
