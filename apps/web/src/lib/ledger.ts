import { randomUUID } from "node:crypto";
import type { SupportedCurrency } from "@/lib/currency";

export type LedgerAccountType = "asset" | "liability" | "revenue" | "expense" | "equity";
export type LedgerDirection = "debit" | "credit";
export type LedgerTransactionStatus = "posted" | "reversed";

export type LedgerAccount = {
  id: string;
  ownerType: "user" | "circle" | "provider" | "treasury" | "protection_reserve" | "system";
  ownerId?: string;
  accountType: LedgerAccountType;
  purpose: string;
  currency: SupportedCurrency;
  normalBalance: LedgerDirection;
  status: "open" | "frozen" | "closed";
  createdAt: string;
};

export type LedgerPosting = {
  id: string;
  transactionId: string;
  accountId: string;
  direction: LedgerDirection;
  amountMinor: bigint;
  currency: SupportedCurrency;
  createdAt: string;
};

export type LedgerTransaction = {
  id: string;
  transactionType: string;
  status: LedgerTransactionStatus;
  effectiveAt: string;
  postedAt: string;
  idempotencyKey: string;
  correlationId?: string;
  externalReference?: string;
  reversesTransactionId?: string;
  metadata: Record<string, string | number | boolean>;
  postingIds: string[];
};

export type LedgerHold = {
  id: string;
  accountId: string;
  amountMinor: bigint;
  purpose: string;
  referenceType: string;
  referenceId: string;
  status: "active" | "captured" | "released" | "expired";
  createdAt: string;
  resolvedAt?: string;
};

export type ReconciliationRecord = {
  id: string;
  source: string;
  currency: SupportedCurrency;
  expectedMinor: bigint;
  observedMinor: bigint;
  differenceMinor: bigint;
  status: "matched" | "investigating" | "resolved";
  statementReference?: string;
  observedAt: string;
  createdAt: string;
  resolvedAt?: string;
};

export type LedgerState = {
  accounts: Map<string, LedgerAccount>;
  transactions: Map<string, LedgerTransaction>;
  postings: LedgerPosting[];
  transactionByIdempotencyKey: Map<string, string>;
  holds: Map<string, LedgerHold>;
  reconciliations: Map<string, ReconciliationRecord>;
};

export type LedgerStateSnapshot = {
  accounts: [string, LedgerAccount][];
  transactions: [string, LedgerTransaction][];
  postings: Array<Omit<LedgerPosting, "amountMinor"> & { amountMinor: string }>;
  transactionByIdempotencyKey: [string, string][];
  holds: [string, Omit<LedgerHold, "amountMinor"> & { amountMinor: string }][];
  reconciliations: [string, Omit<ReconciliationRecord, "expectedMinor" | "observedMinor" | "differenceMinor"> & {
    expectedMinor: string;
    observedMinor: string;
    differenceMinor: string;
  }][];
};

export type PostingInput = {
  account: Omit<LedgerAccount, "id" | "status" | "createdAt"> & { id: string };
  direction: LedgerDirection;
  amountMinor: bigint;
};

export function createLedgerState(): LedgerState {
  return {
    accounts: new Map(),
    transactions: new Map(),
    postings: [],
    transactionByIdempotencyKey: new Map(),
    holds: new Map(),
    reconciliations: new Map(),
  };
}

export function snapshotLedgerState(state: LedgerState): LedgerStateSnapshot {
  return {
    accounts: [...state.accounts.entries()],
    transactions: [...state.transactions.entries()],
    postings: state.postings.map((posting) => ({ ...posting, amountMinor: posting.amountMinor.toString() })),
    transactionByIdempotencyKey: [...state.transactionByIdempotencyKey.entries()],
    holds: [...state.holds.entries()].map(([id, hold]) => [id, { ...hold, amountMinor: hold.amountMinor.toString() }]),
    reconciliations: [...state.reconciliations.entries()].map(([id, record]) => [id, {
      ...record,
      expectedMinor: record.expectedMinor.toString(),
      observedMinor: record.observedMinor.toString(),
      differenceMinor: record.differenceMinor.toString(),
    }]),
  };
}

export function restoreLedgerState(snapshot?: LedgerStateSnapshot): LedgerState {
  if (!snapshot) return createLedgerState();
  return {
    accounts: new Map(snapshot.accounts),
    transactions: new Map(snapshot.transactions),
    postings: snapshot.postings.map((posting) => ({ ...posting, amountMinor: BigInt(posting.amountMinor) })),
    transactionByIdempotencyKey: new Map(snapshot.transactionByIdempotencyKey),
    holds: new Map(snapshot.holds.map(([id, hold]) => [id, { ...hold, amountMinor: BigInt(hold.amountMinor) }])),
    reconciliations: new Map(snapshot.reconciliations.map(([id, record]) => [id, {
      ...record,
      expectedMinor: BigInt(record.expectedMinor),
      observedMinor: BigInt(record.observedMinor),
      differenceMinor: BigInt(record.differenceMinor),
    }])),
  };
}

function ensureAccount(state: LedgerState, input: PostingInput["account"], now: string) {
  validateFundClassification(input);
  const existing = state.accounts.get(input.id);
  if (existing) {
    if (existing.currency !== input.currency || existing.accountType !== input.accountType) {
      throw new Error(`Ledger account ${input.id} does not match its existing definition`);
    }
    if (existing.status !== "open") throw new Error(`Ledger account ${input.id} is not open`);
    return existing;
  }
  const account: LedgerAccount = { ...input, status: "open", createdAt: now };
  state.accounts.set(account.id, account);
  return account;
}

function validateFundClassification(account: PostingInput["account"]) {
  if (account.purpose.startsWith("protocol-fee") && account.ownerType !== "treasury") {
    throw new Error("Protocol fee money must be owned by a treasury account");
  }
  if (account.purpose.startsWith("reserved-protection") && account.ownerType !== "protection_reserve") {
    throw new Error("Protection money must be owned by a protection reserve account");
  }
  if (account.ownerType === "protection_reserve" && !account.purpose.startsWith("reserved-protection")) {
    throw new Error("Protection reserve accounts may only hold reserved protection money");
  }
}

export function postLedgerTransaction(state: LedgerState, input: {
  transactionType: string;
  idempotencyKey: string;
  postings: PostingInput[];
  correlationId?: string;
  externalReference?: string;
  metadata?: LedgerTransaction["metadata"];
  effectiveAt?: string;
}) {
  const existingId = state.transactionByIdempotencyKey.get(input.idempotencyKey);
  if (existingId) return { transaction: state.transactions.get(existingId)!, idempotentReplay: true };
  if (input.postings.length < 2) throw new Error("A ledger transaction requires at least two postings");

  const totals = new Map<SupportedCurrency, { debit: bigint; credit: bigint }>();
  for (const posting of input.postings) {
    validateFundClassification(posting.account);
    if (posting.amountMinor <= BigInt(0)) throw new Error("Ledger posting amounts must be positive");
    const total = totals.get(posting.account.currency) ?? { debit: BigInt(0), credit: BigInt(0) };
    total[posting.direction] += posting.amountMinor;
    totals.set(posting.account.currency, total);
  }
  for (const [currency, total] of totals) {
    if (total.debit !== total.credit) {
      throw new Error(`Unbalanced ledger transaction for ${currency}: debits ${total.debit}, credits ${total.credit}`);
    }
  }

  const now = new Date().toISOString();
  for (const posting of input.postings) {
    const existing = state.accounts.get(posting.account.id);
    if (existing && (existing.currency !== posting.account.currency || existing.accountType !== posting.account.accountType)) {
      throw new Error(`Ledger account ${posting.account.id} does not match its existing definition`);
    }
    if (existing && existing.status !== "open") throw new Error(`Ledger account ${posting.account.id} is not open`);
  }
  const transactionId = `ledger_tx_${randomUUID()}`;
  const postings = input.postings.map((posting) => {
    const account = ensureAccount(state, posting.account, now);
    const entry: LedgerPosting = {
      id: `ledger_posting_${randomUUID()}`,
      transactionId,
      accountId: account.id,
      direction: posting.direction,
      amountMinor: posting.amountMinor,
      currency: account.currency,
      createdAt: now,
    };
    const immutableEntry = Object.freeze(entry);
    state.postings.push(immutableEntry);
    return immutableEntry;
  });
  const transaction: LedgerTransaction = {
    id: transactionId,
    transactionType: input.transactionType,
    status: "posted",
    effectiveAt: input.effectiveAt ?? now,
    postedAt: now,
    idempotencyKey: input.idempotencyKey,
    correlationId: input.correlationId,
    externalReference: input.externalReference,
    metadata: input.metadata ?? {},
    postingIds: postings.map((posting) => posting.id),
  };
  state.transactions.set(transaction.id, transaction);
  state.transactionByIdempotencyKey.set(input.idempotencyKey, transaction.id);
  return { transaction, idempotentReplay: false };
}

export function reverseLedgerTransaction(state: LedgerState, transactionId: string, idempotencyKey: string) {
  const original = state.transactions.get(transactionId);
  if (!original) throw new Error("Ledger transaction not found");
  if (original.status === "reversed") throw new Error("Ledger transaction is already reversed");
  const result = postLedgerTransaction(state, {
    transactionType: `${original.transactionType}_reversal`,
    idempotencyKey,
    correlationId: original.correlationId,
    externalReference: original.externalReference,
    metadata: { reversesTransactionId: original.id },
    postings: state.postings
      .filter((posting) => posting.transactionId === original.id)
      .map((posting) => {
        const account = state.accounts.get(posting.accountId)!;
        return {
          account: {
            id: account.id,
            ownerType: account.ownerType,
            ownerId: account.ownerId,
            accountType: account.accountType,
            purpose: account.purpose,
            currency: account.currency,
            normalBalance: account.normalBalance,
          },
          direction: posting.direction === "debit" ? "credit" as const : "debit" as const,
          amountMinor: posting.amountMinor,
        };
      }),
  });
  if (!result.idempotentReplay) {
    result.transaction.reversesTransactionId = original.id;
    original.status = "reversed";
  }
  return result;
}

export function accountPostedBalanceMinor(state: LedgerState, accountId: string) {
  const account = state.accounts.get(accountId);
  if (!account) return BigInt(0);
  return state.postings.reduce((balance, posting) => {
    if (posting.accountId !== accountId) return balance;
    const increases = posting.direction === account.normalBalance;
    return balance + (increases ? posting.amountMinor : -posting.amountMinor);
  }, BigInt(0));
}

export function accountHeldMinor(state: LedgerState, accountId: string) {
  return [...state.holds.values()].reduce(
    (total, hold) => total + (hold.accountId === accountId && hold.status === "active" ? hold.amountMinor : BigInt(0)),
    BigInt(0),
  );
}

export function accountAvailableBalanceMinor(state: LedgerState, accountId: string) {
  return accountPostedBalanceMinor(state, accountId) - accountHeldMinor(state, accountId);
}

export function createLedgerHold(state: LedgerState, input: Omit<LedgerHold, "id" | "status" | "createdAt">) {
  if (input.amountMinor <= BigInt(0)) throw new Error("Hold amount must be positive");
  const duplicate = [...state.holds.values()].find(
    (hold) => hold.referenceType === input.referenceType && hold.referenceId === input.referenceId && hold.purpose === input.purpose,
  );
  if (duplicate) return { hold: duplicate, idempotentReplay: true };
  if (accountAvailableBalanceMinor(state, input.accountId) < input.amountMinor) {
    throw new Error("Insufficient available balance for hold");
  }
  const hold: LedgerHold = {
    ...input,
    id: `ledger_hold_${randomUUID()}`,
    status: "active",
    createdAt: new Date().toISOString(),
  };
  state.holds.set(hold.id, hold);
  return { hold, idempotentReplay: false };
}

export function resolveLedgerHold(state: LedgerState, holdId: string, status: "captured" | "released" | "expired") {
  const hold = state.holds.get(holdId);
  if (!hold) throw new Error("Ledger hold not found");
  if (hold.status !== "active") throw new Error("Ledger hold is already resolved");
  hold.status = status;
  hold.resolvedAt = new Date().toISOString();
  return hold;
}

export function recordReconciliation(state: LedgerState, input: {
  source: string;
  currency: SupportedCurrency;
  expectedMinor: bigint;
  observedMinor: bigint;
  statementReference?: string;
  observedAt?: string;
}) {
  const differenceMinor = input.observedMinor - input.expectedMinor;
  const now = new Date().toISOString();
  const record: ReconciliationRecord = {
    id: `reconciliation_${randomUUID()}`,
    source: input.source,
    currency: input.currency,
    expectedMinor: input.expectedMinor,
    observedMinor: input.observedMinor,
    differenceMinor,
    status: differenceMinor === BigInt(0) ? "matched" : "investigating",
    statementReference: input.statementReference,
    observedAt: input.observedAt ?? now,
    createdAt: now,
  };
  state.reconciliations.set(record.id, record);
  return record;
}
