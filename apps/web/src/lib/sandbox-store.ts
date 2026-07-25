import { createHash, randomUUID } from "node:crypto";
import { formatMoney, type SupportedCurrency } from "@/lib/currency";
import type { SavingsGoal } from "@/lib/circle-goals";
import { getSandboxSwapQuote } from "@/lib/wallet-fx";
import {
  accountAvailableBalanceMinor,
  accountHeldMinor,
  accountPostedBalanceMinor,
  createLedgerState,
  postLedgerTransaction,
  restoreLedgerState,
  snapshotLedgerState,
  type LedgerAccount,
  type LedgerState,
  type LedgerStateSnapshot,
  type PostingInput,
} from "@/lib/ledger";
import { buildReputationProfile } from "@/lib/reputation";

export type SandboxAccount = {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  verificationStatus: "demo_verified";
  protectedAccount: string;
  createdAt: string;
};

export type CircleMode = "tracker" | "protected";
export type CircleRole = "organizer" | "member";
export type ContributionStatus = "awaiting" | "reported" | "confirmed" | "verified" | "late";
export type ProtectionType = "member_backed" | "reserve_backed";

export type ProtectionClaim = {
  id: string;
  memberId: string;
  round: number;
  amount: number;
  status: "paid" | "recovery_due";
  createdAt: string;
};

export type ProtectionPolicy = {
  type: ProtectionType;
  label: "Member Protected" | "Payout Guaranteed";
  payoutGuaranteed: boolean;
  depositRounds: number;
  earlySlotRule: "earned" | "underwritten";
  gracePeriodDays: number;
  retryScheduleDays: number[];
  guarantorName?: string;
  requiredCoverage: number;
  coverageLimit: number;
  coverageRemaining: number;
  coverageStatus: "member_funded" | "reserved" | "exhausted" | "released";
};

export type SandboxCircleMember = {
  id: string;
  accountId?: string;
  name: string;
  initials: string;
  role: CircleRole;
  payoutPosition: number;
  paymentRail: "Bank" | "Card" | "Mobile money" | "Cash" | "Wallet";
  contributionStatus: ContributionStatus;
  securityDepositStatus?: "due" | "funded" | "refunded" | "used";
  requiredDepositAmount?: number;
  securityDepositRemaining?: number;
  missedPayments?: number;
  arrearsStatus?: "clear" | "deposit_used" | "recovery_due";
  reportedAt?: string;
  confirmedAt?: string;
  payoutPreference?: {
    preferredPosition: number;
    reason: string;
    submittedAt: string;
    status: "recorded";
  };
};

export type SandboxCircle = {
  id: string;
  name: string;
  tradition: string;
  mode: CircleMode;
  journey: "new" | "existing";
  visibility: "private" | "discoverable";
  goal: SavingsGoal;
  goalDescription: string;
  targetMembers: number;
  targetAmount: number;
  contribution: number;
  currency: SupportedCurrency;
  cadence: "weekly" | "fortnightly" | "monthly";
  status: "forming" | "active" | "paused" | "completed";
  currentRound: number;
  completedRounds: number[];
  completedAt?: string;
  completionReward?: number;
  protectionPolicy: ProtectionPolicy;
  protectionClaims: ProtectionClaim[];
  nextDueDate: string;
  organizerAccountId: string;
  inviteCode: string;
  createdAt: string;
  members: SandboxCircleMember[];
};

export type SettlementStep = {
  key: "payment_confirmed" | "converted" | "account_funded" | "contribution_recorded";
  label: string;
  detail: string;
  completedAt: string;
};

export type GiwaContributionRecord = {
  network: "GIWA Sepolia";
  chainId: 91342;
  status: "confirmed";
  transactionHash: string;
  explorerUrl: string;
  blockNumber: number;
  contractAddress: string;
  confirmedAt: string;
  testnet: true;
};

export type SettlementRecord = {
  id: string;
  providerEventId: string;
  paymentSessionId: string;
  circleId: string;
  accountId: string;
  amount: number;
  currency: string;
  status: "settled";
  simulatedTransactionHash: string;
  onchain?: GiwaContributionRecord;
  createdAt: string;
  steps: SettlementStep[];
};

export type ActivityRecord = {
  id: string;
  accountId: string;
  title: string;
  detail: string;
  amount?: string;
  category: "contribution" | "payout" | "account" | "circle";
  occurredAt: string;
};

export type NotificationRecord = {
  id: string;
  accountId: string;
  title: string;
  detail: string;
  kind: "success" | "reminder" | "information";
  read: boolean;
  createdAt: string;
};

export type SandboxStore = {
  accounts: Map<string, SandboxAccount>;
  circles: Map<string, SandboxCircle>;
  walletBalances: Map<string, number>;
  ledger: LedgerState;
  settlements: Map<string, SettlementRecord>;
  settlementByEvent: Map<string, string>;
  activities: ActivityRecord[];
  notifications: NotificationRecord[];
};

export type SandboxStoreSnapshot = {
  version: 1 | 2;
  accounts: [string, SandboxAccount][];
  circles: [string, SandboxCircle][];
  walletBalances: [string, number][];
  ledger?: LedgerStateSnapshot;
  settlements: [string, SettlementRecord][];
  settlementByEvent: [string, string][];
  activities: ActivityRecord[];
  notifications: NotificationRecord[];
};

declare global {
  var circleSandboxStore: SandboxStore | undefined;
}

function protectedAccountFor(accountId: string) {
  return `0x${createHash("sha256").update(`circle-sandbox:${accountId}`).digest("hex").slice(0, 40)}`;
}

function initialsFor(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function slugFor(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || `circle-${randomUUID().slice(0, 8)}`;
}

export function requiredDepositRoundsForPosition(position: number, memberCount: number) {
  const edgeSize = Math.max(1, Math.ceil(memberCount * 0.2));
  if (position <= edgeSize) return 3;
  if (position > memberCount - edgeSize) return 1;
  return 2;
}

function requiredDepositAmount(position: number, memberCount: number, contribution: number) {
  return roundedMoney(requiredDepositRoundsForPosition(position, memberCount) * contribution);
}

function totalRequiredMemberCover(contribution: number, memberCount: number) {
  return roundedMoney(Array.from(
    { length: memberCount },
    (_, index) => requiredDepositAmount(index + 1, memberCount, contribution),
  ).reduce((total, amount) => total + amount, 0));
}

function memberBackedPolicy(contribution: number, memberCount = 1): ProtectionPolicy {
  const totalMemberCover = totalRequiredMemberCover(contribution, memberCount);
  return {
    type: "member_backed",
    label: "Member Protected",
    payoutGuaranteed: false,
    depositRounds: 3,
    earlySlotRule: "earned",
    gracePeriodDays: 3,
    retryScheduleDays: [1, 3],
    requiredCoverage: 0,
    coverageLimit: totalMemberCover,
    coverageRemaining: totalMemberCover,
    coverageStatus: "member_funded",
  };
}

function seedStore(): SandboxStore {
  const account: SandboxAccount = {
    id: "demo_mide",
    name: "Mide",
    email: "mide@example.com",
    phone: "+44 7700 900000",
    country: "United Kingdom",
    verificationStatus: "demo_verified",
    protectedAccount: protectedAccountFor("demo_mide"),
    createdAt: "2026-07-01T09:00:00.000Z",
  };

  const familyGoals: SandboxCircle = {
    id: "family-goals",
    name: "Family goals",
    tradition: "Ajo / Esusu",
    mode: "protected",
    journey: "new",
    visibility: "discoverable",
    goal: "Emergency fund",
    goalDescription: "Pay ₦20,000 each week and receive ₦200,000 on your payout turn.",
    targetMembers: 10,
    targetAmount: 200_000,
    contribution: 20_000,
    currency: "NGN",
    cadence: "weekly",
    status: "forming",
    currentRound: 1,
    completedRounds: [],
    protectionPolicy: memberBackedPolicy(20_000, 10),
    protectionClaims: [],
    nextDueDate: "2026-07-28T17:00:00.000Z",
    organizerAccountId: "demo_sarah",
    inviteCode: "FG-7K4P2Q",
    createdAt: "2026-05-29T17:30:00.000Z",
    members: [
      { id: "member_mide", accountId: account.id, name: "Mide", initials: "MO", role: "member", payoutPosition: 4, paymentRail: "Bank", contributionStatus: "awaiting", securityDepositStatus: "funded" },
      { id: "member_sarah", accountId: "demo_sarah", name: "Sarah", initials: "SA", role: "organizer", payoutPosition: 2, paymentRail: "Bank", contributionStatus: "verified", securityDepositStatus: "funded", confirmedAt: "2026-07-20T09:40:00.000Z" },
      { id: "member_daniel", name: "Daniel", initials: "DA", role: "member", payoutPosition: 1, paymentRail: "Card", contributionStatus: "verified", confirmedAt: "2026-07-20T11:12:00.000Z" },
      { id: "member_aisha", name: "Aisha", initials: "AI", role: "member", payoutPosition: 3, paymentRail: "Mobile money", contributionStatus: "awaiting" },
      { id: "member_kofi", name: "Kofi", initials: "KO", role: "member", payoutPosition: 5, paymentRail: "Wallet", contributionStatus: "awaiting" },
      { id: "member_amara", name: "Amara", initials: "AM", role: "member", payoutPosition: 6, paymentRail: "Bank", contributionStatus: "awaiting" },
    ],
  };

  const marketCircle: SandboxCircle = {
    id: "market-circle",
    name: "Market circle",
    tradition: "Ajo",
    mode: "tracker",
    journey: "existing",
    visibility: "private",
    goal: "Business",
    goalDescription: "Weekly working-capital savings for local traders.",
    targetMembers: 5,
    targetAmount: 250,
    contribution: 50,
    currency: "GBP",
    cadence: "weekly",
    status: "active",
    currentRound: 4,
    completedRounds: [1, 2, 3],
    protectionPolicy: memberBackedPolicy(50, 5),
    protectionClaims: [],
    nextDueDate: "2026-07-24T17:00:00.000Z",
    organizerAccountId: account.id,
    inviteCode: "MC-2H8R5N",
    createdAt: "2026-07-12T10:00:00.000Z",
    members: [
      { id: "market_mide", accountId: account.id, name: "Mide", initials: "MO", role: "organizer", payoutPosition: 3, paymentRail: "Bank", contributionStatus: "confirmed", reportedAt: "2026-07-20T08:30:00.000Z", confirmedAt: "2026-07-20T08:35:00.000Z" },
      { id: "market_grace", name: "Grace", initials: "GR", role: "member", payoutPosition: 1, paymentRail: "Cash", contributionStatus: "reported", reportedAt: "2026-07-21T07:50:00.000Z" },
      { id: "market_tola", name: "Tola", initials: "TO", role: "member", payoutPosition: 2, paymentRail: "Bank", contributionStatus: "confirmed", reportedAt: "2026-07-20T10:00:00.000Z", confirmedAt: "2026-07-20T10:25:00.000Z" },
      { id: "market_bisi", name: "Bisi", initials: "BI", role: "member", payoutPosition: 4, paymentRail: "Mobile money", contributionStatus: "awaiting" },
      { id: "market_ada", name: "Ada", initials: "AD", role: "member", payoutPosition: 5, paymentRail: "Cash", contributionStatus: "late" },
    ],
  };

  return {
    accounts: new Map([[account.id, account]]),
    circles: new Map([[familyGoals.id, familyGoals], [marketCircle.id, marketCircle]]),
    walletBalances: new Map(),
    ledger: createLedgerState(),
    settlements: new Map(),
    settlementByEvent: new Map(),
    activities: [
      { id: "act_4", accountId: account.id, title: "Market circle imported", detail: "Existing Ajo circle · Tracker mode", category: "circle", occurredAt: "2026-07-12T10:00:00.000Z" },
      { id: "act_3", accountId: account.id, title: "Round 2 contribution recorded", detail: "Family goals · Bank transfer", amount: "£100", category: "contribution", occurredAt: "2026-06-28T10:42:00.000Z" },
      { id: "act_2", accountId: account.id, title: "Family goals activated", detail: "All six security deposits were confirmed", category: "circle", occurredAt: "2026-05-30T12:15:00.000Z" },
      { id: "act_1", accountId: account.id, title: "Protected account created", detail: "Recovery details confirmed", category: "account", occurredAt: "2026-05-29T17:20:00.000Z" },
    ],
    notifications: [
      { id: "note_3", accountId: account.id, title: "Grace reported a contribution", detail: "Confirm receipt in Market circle after checking your bank or cash record.", kind: "information", read: false, createdAt: "2026-07-21T07:50:00.000Z" },
      { id: "note_2", accountId: account.id, title: "Contribution due in 7 days", detail: "Pay £100 into Family goals by 28 July.", kind: "reminder", read: false, createdAt: "2026-07-21T08:00:00.000Z" },
      { id: "note_1", accountId: account.id, title: "Sarah receives the next pot", detail: "Once all six contributions settle, £600 is released automatically.", kind: "information", read: true, createdAt: "2026-07-18T09:30:00.000Z" },
    ],
  };
}

export function getSandboxStore() {
  if (!globalThis.circleSandboxStore) globalThis.circleSandboxStore = seedStore();
  globalThis.circleSandboxStore.walletBalances ??= new Map();
  globalThis.circleSandboxStore.ledger ??= createLedgerState();
  for (const circle of globalThis.circleSandboxStore.circles.values()) {
    circle.status ??= circle.members.length < circle.targetMembers ? "forming" : "active";
    circle.completedRounds ??= [];
    circle.protectionPolicy ??= memberBackedPolicy(circle.contribution, circle.targetMembers);
    circle.protectionClaims ??= [];
    for (const member of circle.members) {
      member.missedPayments ??= 0;
      member.arrearsStatus ??= "clear";
      member.requiredDepositAmount ??= requiredDepositAmount(
        member.payoutPosition,
        circle.targetMembers,
        circle.contribution,
      );
      member.securityDepositRemaining ??= member.securityDepositStatus === "funded"
        ? member.requiredDepositAmount
        : 0;
    }
  }
  return globalThis.circleSandboxStore;
}

export function snapshotSandboxStore(): SandboxStoreSnapshot {
  const store = getSandboxStore();
  return {
    version: 2,
    accounts: [...store.accounts.entries()],
    circles: [...store.circles.entries()],
    walletBalances: [...store.walletBalances.entries()],
    ledger: snapshotLedgerState(store.ledger),
    settlements: [...store.settlements.entries()],
    settlementByEvent: [...store.settlementByEvent.entries()],
    activities: store.activities,
    notifications: store.notifications,
  };
}

export function restoreSandboxStore(snapshot: SandboxStoreSnapshot) {
  if (![1, 2].includes(snapshot.version)) throw new Error("Unsupported sandbox data version");
  globalThis.circleSandboxStore = {
    accounts: new Map(snapshot.accounts),
    circles: new Map(snapshot.circles),
    walletBalances: new Map(snapshot.walletBalances),
    ledger: restoreLedgerState(snapshot.ledger),
    settlements: new Map(snapshot.settlements),
    settlementByEvent: new Map(snapshot.settlementByEvent),
    activities: snapshot.activities,
    notifications: snapshot.notifications,
  };
  return getSandboxStore();
}

export function getAdminOverview() {
  const store = getSandboxStore();
  const circles = [...store.circles.values()];
  const completedCircles = circles.filter((circle) => circle.status === "completed");
  const completedOrganizers = new Set(completedCircles.map((circle) => circle.organizerAccountId));
  const repeatOrganizers = [...completedOrganizers].filter((accountId) => {
    const completionDates = completedCircles
      .filter((circle) => circle.organizerAccountId === accountId && circle.completedAt)
      .map((circle) => circle.completedAt!);
    return circles.some((circle) =>
      circle.organizerAccountId === accountId
      && completionDates.some((completedAt) => circle.createdAt > completedAt),
    );
  });
  const organizerReferrals = circles.reduce((total, circle) => total + circle.members.filter((member) =>
    member.accountId
    && member.accountId !== circle.organizerAccountId
    && circles.some((candidate) => candidate.organizerAccountId === member.accountId),
  ).length, 0);
  const payoutPreferences = circles.flatMap((circle) => circle.members
    .filter((member) => member.payoutPreference)
    .map((member) => ({ circle, member, preference: member.payoutPreference! })))
    .sort((left, right) => right.preference.submittedAt.localeCompare(left.preference.submittedAt));
  return {
    accounts: [...store.accounts.values()].filter((account) => account.id !== "demo_mide").length,
    protectedCircles: circles.filter((circle) => circle.mode === "protected").length,
    openCircles: circles.filter((circle) => circle.mode === "protected" && circle.visibility === "discoverable" && circle.members.length < circle.targetMembers).length,
    depositsDue: circles.flatMap((circle) => circle.members).filter((member) => member.securityDepositStatus === "due").length,
    settlements: store.settlements.size,
    ledgerTransactions: store.ledger.transactions.size,
    ledgerPostings: store.ledger.postings.length,
    activeHolds: [...store.ledger.holds.values()].filter((hold) => hold.status === "active").length,
    reconciliationBreaks: [...store.ledger.reconciliations.values()].filter((record) => record.status === "investigating").length,
    completedCircles: completedCircles.length,
    repeatOrganizerRate: completedOrganizers.size ? Math.round((repeatOrganizers.length / completedOrganizers.size) * 100) : 0,
    organizerReferrals,
    openRecoveries: circles.flatMap((circle) => circle.members).filter((member) => member.arrearsStatus === "recovery_due").length,
    payoutPreferences,
  };
}

function walletBalanceKey(accountId: string, currency: SupportedCurrency) {
  return `${accountId}:${currency}`;
}

function roundedMoney(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function toMinor(amount: number) {
  return BigInt(Math.round((amount + Number.EPSILON) * 100));
}

function fromMinor(amountMinor: bigint) {
  return Number(amountMinor) / 100;
}

function ledgerAccount(input: {
  id: string;
  ownerType: LedgerAccount["ownerType"];
  ownerId?: string;
  accountType: LedgerAccount["accountType"];
  purpose: string;
  currency: SupportedCurrency;
}): PostingInput["account"] {
  return {
    ...input,
    normalBalance: input.accountType === "asset" || input.accountType === "expense" ? "debit" : "credit",
  };
}

function userAvailableAccount(accountId: string, currency: SupportedCurrency) {
  return ledgerAccount({
    id: `liability:user:${accountId}:available:${currency}`,
    ownerType: "user",
    ownerId: accountId,
    accountType: "liability",
    purpose: "available",
    currency,
  });
}

function userDepositAccount(accountId: string, circleId: string, currency: SupportedCurrency) {
  return ledgerAccount({
    id: `liability:user:${accountId}:circle:${circleId}:security-deposit:${currency}`,
    ownerType: "user",
    ownerId: accountId,
    accountType: "liability",
    purpose: `security-deposit:${circleId}`,
    currency,
  });
}

function roundPotAccount(circleId: string, round: number, currency: SupportedCurrency) {
  return ledgerAccount({
    id: `liability:circle:${circleId}:round:${round}:pot:${currency}`,
    ownerType: "circle",
    ownerId: circleId,
    accountType: "liability",
    purpose: `round:${round}:pot`,
    currency,
  });
}

function rewardBudgetAccount(circleId: string, currency: SupportedCurrency) {
  return ledgerAccount({
    id: `equity:treasury:completion-reward-budget:${circleId}:${currency}`,
    ownerType: "treasury",
    ownerId: circleId,
    accountType: "equity",
    purpose: `completion-reward-budget:${circleId}`,
    currency,
  });
}

function protectionCapitalAccount(circleId: string, currency: SupportedCurrency) {
  return ledgerAccount({
    id: `equity:protection-reserve:${circleId}:${currency}`,
    ownerType: "protection_reserve",
    ownerId: circleId,
    accountType: "equity",
    purpose: "reserved-protection-capital",
    currency,
  });
}

function providerClearingAccount(currency: SupportedCurrency) {
  return ledgerAccount({
    id: `asset:provider:sandbox-clearing:${currency}`,
    ownerType: "provider",
    ownerId: "sandbox",
    accountType: "asset",
    purpose: "clearing",
    currency,
  });
}

function syncWalletProjection(accountId: string, currency: SupportedCurrency) {
  const store = getSandboxStore();
  const balance = fromMinor(accountAvailableBalanceMinor(store.ledger, userAvailableAccount(accountId, currency).id));
  store.walletBalances.set(walletBalanceKey(accountId, currency), balance);
  return balance;
}

function postSandboxLedger(input: Parameters<typeof postLedgerTransaction>[1]) {
  return postLedgerTransaction(getSandboxStore().ledger, input);
}

function ensureRewardBudget(circle: SandboxCircle, amount: number) {
  const state = getSandboxStore().ledger;
  const account = rewardBudgetAccount(circle.id, circle.currency);
  if (accountPostedBalanceMinor(state, account.id) >= toMinor(amount)) return;
  postSandboxLedger({
    transactionType: "completion_reward_budget_funded",
    idempotencyKey: `reward:${circle.id}:budget-funded`,
    correlationId: circle.id,
    metadata: { circleId: circle.id, sandboxSponsor: true },
    postings: [
      { account: providerClearingAccount(circle.currency), direction: "debit", amountMinor: toMinor(amount) },
      { account, direction: "credit", amountMinor: toMinor(amount) },
    ],
  });
}

function ensureProtectionCapital(circle: SandboxCircle, amount: number) {
  const state = getSandboxStore().ledger;
  const account = protectionCapitalAccount(circle.id, circle.currency);
  if (accountPostedBalanceMinor(state, account.id) >= toMinor(amount)) return;
  postSandboxLedger({
    transactionType: "protection_reserve_capital_funded",
    idempotencyKey: `protection:${circle.id}:capital-funded`,
    correlationId: circle.id,
    metadata: { circleId: circle.id, sandboxSponsor: true },
    postings: [
      { account: providerClearingAccount(circle.currency), direction: "debit", amountMinor: toMinor(amount) },
      { account, direction: "credit", amountMinor: toMinor(amount) },
    ],
  });
}

export function getWalletBalances(accountId: string) {
  return Object.fromEntries(
    (["GBP", "NGN", "USD", "EUR"] as SupportedCurrency[]).map((currency) => [
      currency,
      syncWalletProjection(accountId, currency),
    ]),
  ) as Record<SupportedCurrency, number>;
}

export function getSandboxLedger() {
  return getSandboxStore().ledger;
}

export function getLedgerBalanceSummaries(accountId: string) {
  const ledger = getSandboxStore().ledger;
  return Object.fromEntries((["GBP", "NGN", "USD", "EUR"] as SupportedCurrency[]).map((currency) => {
    const accountIdForCurrency = userAvailableAccount(accountId, currency).id;
    const postedMinor = accountPostedBalanceMinor(ledger, accountIdForCurrency);
    const heldMinor = accountHeldMinor(ledger, accountIdForCurrency);
    return [currency, {
      posted: fromMinor(postedMinor),
      pendingCredits: 0,
      pendingDebits: 0,
      held: fromMinor(heldMinor),
      available: fromMinor(postedMinor - heldMinor),
    }];
  }));
}

export function addSandboxWalletFunds(input: {
  accountId: string;
  amount: number;
  currency: SupportedCurrency;
  method: "bank_transfer" | "debit_card" | "mobile_money" | "crypto";
  stablecoin?: "USDC";
  network?: "GIWA Sepolia";
}) {
  const store = getSandboxStore();
  const createdAt = new Date().toISOString();
  const depositReference = `sandbox_deposit_${randomUUID()}`;
  postSandboxLedger({
    transactionType: "wallet_deposit",
    idempotencyKey: depositReference,
    externalReference: depositReference,
    metadata: { accountId: input.accountId, method: input.method },
    postings: [
      {
        account: ledgerAccount({
          id: `asset:provider:sandbox-clearing:${input.currency}`,
          ownerType: "provider",
          ownerId: "sandbox",
          accountType: "asset",
          purpose: "clearing",
          currency: input.currency,
        }),
        direction: "debit",
        amountMinor: toMinor(input.amount),
      },
      { account: userAvailableAccount(input.accountId, input.currency), direction: "credit", amountMinor: toMinor(input.amount) },
    ],
  });
  const balance = syncWalletProjection(input.accountId, input.currency);
  const methodLabel = {
    bank_transfer: "Bank transfer",
    debit_card: "Debit card",
    mobile_money: "Mobile money",
    crypto: input.stablecoin && input.network ? `${input.stablecoin} · ${input.network}` : "USDC stablecoin",
  }[input.method];
  store.activities.unshift({
    id: `act_${randomUUID()}`,
    accountId: input.accountId,
    title: "Money added to wallet",
    detail: `${methodLabel} · Sandbox deposit`,
    amount: formatMoney(input.amount, input.currency, 2),
    category: "account",
    occurredAt: createdAt,
  });
  store.notifications.unshift({
    id: `note_${randomUUID()}`,
    accountId: input.accountId,
    title: "Wallet deposit complete",
    detail: `${formatMoney(input.amount, input.currency, 2)} is ready to use in your circles.`,
    kind: "success",
    read: false,
    createdAt,
  });
  return { balance, balances: getWalletBalances(input.accountId), createdAt };
}

export function sendSandboxWalletFunds(input: {
  accountId: string;
  amount: number;
  currency: SupportedCurrency;
  method: "bank_account" | "mobile_money" | "crypto_address";
  destination: string;
}) {
  const store = getSandboxStore();
  const currentBalance = syncWalletProjection(input.accountId, input.currency);
  if (currentBalance < input.amount) {
    return { error: "Your wallet balance is too low for this transfer", status: 409 } as const;
  }
  const createdAt = new Date().toISOString();
  const withdrawalReference = `sandbox_withdrawal_${randomUUID()}`;
  postSandboxLedger({
    transactionType: "wallet_withdrawal",
    idempotencyKey: withdrawalReference,
    externalReference: withdrawalReference,
    metadata: { accountId: input.accountId, method: input.method },
    postings: [
      { account: userAvailableAccount(input.accountId, input.currency), direction: "debit", amountMinor: toMinor(input.amount) },
      {
        account: ledgerAccount({
          id: `asset:provider:sandbox-clearing:${input.currency}`,
          ownerType: "provider",
          ownerId: "sandbox",
          accountType: "asset",
          purpose: "clearing",
          currency: input.currency,
        }),
        direction: "credit",
        amountMinor: toMinor(input.amount),
      },
    ],
  });
  const balance = syncWalletProjection(input.accountId, input.currency);
  const methodLabel = {
    bank_account: "Bank account",
    mobile_money: "Mobile money",
    crypto_address: "Crypto address",
  }[input.method];
  const maskedDestination = input.destination.length > 8
    ? `${input.destination.slice(0, 4)}…${input.destination.slice(-4)}`
    : input.destination;
  store.activities.unshift({
    id: `act_${randomUUID()}`,
    accountId: input.accountId,
    title: "Money sent from wallet",
    detail: `${methodLabel} · ${maskedDestination} · Sandbox withdrawal`,
    amount: formatMoney(input.amount, input.currency, 2),
    category: "account",
    occurredAt: createdAt,
  });
  store.notifications.unshift({
    id: `note_${randomUUID()}`,
    accountId: input.accountId,
    title: "Wallet transfer sent",
    detail: `${formatMoney(input.amount, input.currency, 2)} was sent to your ${methodLabel.toLowerCase()}.`,
    kind: "success",
    read: false,
    createdAt,
  });
  return {
    id: `wallet_send_${randomUUID()}`,
    balance,
    balances: getWalletBalances(input.accountId),
    transferStatus: "sent" as const,
    createdAt,
  };
}

export function swapSandboxWalletFunds(input: {
  accountId: string;
  amount: number;
  from: SupportedCurrency;
  to: SupportedCurrency;
}) {
  const store = getSandboxStore();
  const sourceBalance = syncWalletProjection(input.accountId, input.from);
  if (sourceBalance < input.amount) {
    return { error: `Your ${input.from} balance is too low for this swap`, status: 409 } as const;
  }

  const quote = getSandboxSwapQuote(input.from, input.to, input.amount);
  const createdAt = new Date().toISOString();
  const swapReference = `sandbox_swap_${randomUUID()}`;
  postSandboxLedger({
    transactionType: "wallet_fx_swap",
    idempotencyKey: swapReference,
    externalReference: swapReference,
    metadata: { accountId: input.accountId, from: input.from, to: input.to, rate: quote.rate },
    postings: [
      { account: userAvailableAccount(input.accountId, input.from), direction: "debit", amountMinor: toMinor(input.amount) },
      {
        account: ledgerAccount({
          id: `liability:system:fx-bridge:${input.from}`,
          ownerType: "system",
          accountType: "liability",
          purpose: "fx-bridge",
          currency: input.from,
        }),
        direction: "credit",
        amountMinor: toMinor(input.amount),
      },
      {
        account: ledgerAccount({
          id: `asset:system:fx-bridge:${input.to}`,
          ownerType: "system",
          accountType: "asset",
          purpose: "fx-bridge",
          currency: input.to,
        }),
        direction: "debit",
        amountMinor: toMinor(quote.targetAmount),
      },
      { account: userAvailableAccount(input.accountId, input.to), direction: "credit", amountMinor: toMinor(quote.targetAmount) },
    ],
  });
  syncWalletProjection(input.accountId, input.from);
  syncWalletProjection(input.accountId, input.to);
  store.activities.unshift({
    id: `act_${randomUUID()}`,
    accountId: input.accountId,
    title: "Currency swapped",
    detail: `${formatMoney(input.amount, input.from, 2)} to ${formatMoney(quote.targetAmount, input.to, 2)} · Sandbox rate`,
    amount: formatMoney(quote.targetAmount, input.to, 2),
    category: "account",
    occurredAt: createdAt,
  });
  store.notifications.unshift({
    id: `note_${randomUUID()}`,
    accountId: input.accountId,
    title: "Currency swap complete",
    detail: `${formatMoney(quote.targetAmount, input.to, 2)} is now available in your wallet.`,
    kind: "success",
    read: false,
    createdAt,
  });

  return {
    id: `wallet_swap_${randomUUID()}`,
    from: input.from,
    to: input.to,
    sourceAmount: input.amount,
    ...quote,
    balances: getWalletBalances(input.accountId),
    createdAt,
  };
}

export function contributeFromSandboxWallet(input: { accountId: string; circleId: string }) {
  const store = getSandboxStore();
  const circle = getSandboxCircle(input.circleId);
  if (!circle) return { error: "Circle not found", status: 404 } as const;
  if (circle.mode !== "protected") return { error: "Only protected circles can receive in-app wallet contributions", status: 409 } as const;
  const member = circle.members.find((item) => item.accountId === input.accountId);
  if (!member) return { error: "You are not a member of this circle", status: 403 } as const;
  if (member.securityDepositStatus !== "funded") return { error: "Fund your refundable security deposit before making circle contributions", status: 409 } as const;
  if (circle.members.length < circle.targetMembers) return { error: `This circle needs ${circle.targetMembers - circle.members.length} more member${circle.targetMembers - circle.members.length === 1 ? "" : "s"} before contributions begin`, status: 409 } as const;
  if (circle.status !== "active") return { error: "This circle cannot collect contributions until every required deposit and reserve reservation is confirmed", status: 409 } as const;
  if (member.contributionStatus === "verified") return { error: "Your contribution for this round is already complete", status: 409 } as const;
  const currentBalance = syncWalletProjection(input.accountId, circle.currency);
  if (currentBalance < circle.contribution) {
    return { error: `Add at least ${formatMoney(roundedMoney(circle.contribution - currentBalance), circle.currency, 2)} more to your wallet first`, status: 409 } as const;
  }
  const createdAt = new Date().toISOString();
  postSandboxLedger({
    transactionType: "circle_contribution",
    idempotencyKey: `circle:${circle.id}:round:${circle.currentRound}:member:${member.id}:contribution`,
    correlationId: `${circle.id}:${circle.currentRound}`,
    metadata: { accountId: input.accountId, circleId: circle.id, round: circle.currentRound },
    postings: [
      { account: userAvailableAccount(input.accountId, circle.currency), direction: "debit", amountMinor: toMinor(circle.contribution) },
      { account: roundPotAccount(circle.id, circle.currentRound, circle.currency), direction: "credit", amountMinor: toMinor(circle.contribution) },
    ],
  });
  const balance = syncWalletProjection(input.accountId, circle.currency);
  member.contributionStatus = "verified";
  member.paymentRail = "Wallet";
  member.reportedAt = createdAt;
  member.confirmedAt = createdAt;
  store.activities.unshift({
    id: `act_${randomUUID()}`,
    accountId: input.accountId,
    title: "Circle contribution paid",
    detail: `${circle.name} · In-app wallet`,
    amount: formatMoney(circle.contribution, circle.currency, 2),
    category: "contribution",
    occurredAt: createdAt,
  });
  store.notifications.unshift({
    id: `note_${randomUUID()}`,
    accountId: input.accountId,
    title: "Your contribution is complete",
    detail: `${formatMoney(circle.contribution, circle.currency, 2)} was paid to ${circle.name} from your wallet.`,
    kind: "success",
    read: false,
    createdAt,
  });
  const roundResult = advanceProtectedCircleIfReady(circle);
  return { circle, member, balance, balances: getWalletBalances(input.accountId), roundResult, status: 200 } as const;
}

export function createSandboxAccount(input: Pick<SandboxAccount, "name" | "email" | "phone" | "country">) {
  const store = getSandboxStore();
  const id = `demo_${randomUUID()}`;
  const account: SandboxAccount = { ...input, id, verificationStatus: "demo_verified", protectedAccount: protectedAccountFor(id), createdAt: new Date().toISOString() };
  store.accounts.set(id, account);
  store.activities.unshift({ id: `act_${randomUUID()}`, accountId: id, title: "Protected account created", detail: "Sandbox identity and recovery details confirmed", category: "account", occurredAt: account.createdAt });
  store.notifications.unshift({ id: `note_${randomUUID()}`, accountId: id, title: "Welcome to The Circle", detail: "Your sandbox account is ready. You can now create or join a savings circle.", kind: "success", read: false, createdAt: account.createdAt });
  return account;
}

export function findSandboxAccount(accountId?: string) {
  return accountId ? getSandboxStore().accounts.get(accountId) : undefined;
}

export function findSandboxAccountByEmail(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  return [...getSandboxStore().accounts.values()].find((account) => account.id !== "demo_mide" && account.email.toLowerCase() === normalizedEmail);
}

export function getSandboxAccount(accountId: string) {
  const account = findSandboxAccount(accountId);
  if (!account) throw new Error("Sandbox account not found");
  return account;
}

export function getCirclesForAccount(accountId: string) {
  return [...getSandboxStore().circles.values()].filter((circle) => circle.members.some((member) => member.accountId === accountId));
}

export function getDiscoverableCircles(accountId: string) {
  return [...getSandboxStore().circles.values()].filter((circle) =>
    circle.visibility === "discoverable"
    && circle.mode === "protected"
    && circle.members.length < circle.targetMembers
    && !circle.members.some((member) => member.accountId === accountId),
  );
}

export type TrustLevel = "new" | "building" | "established";

export function trustLevelForCompletedPayments(completedPayments: number): TrustLevel {
  if (completedPayments >= 3) return "established";
  if (completedPayments >= 1) return "building";
  return "new";
}

export function getAccountTrustSummary(accountId: string) {
  const circles = getCirclesForAccount(accountId);
  const completedPayments = circles.reduce((total, circle) => {
    const member = circle.members.find((item) => item.accountId === accountId);
    return total + (member && ["confirmed", "verified"].includes(member.contributionStatus) ? 1 : 0);
  }, 0);
  return {
    level: trustLevelForCompletedPayments(completedPayments),
    completedPayments,
    circleCount: circles.length,
  };
}

export function getReputationProfile(accountId: string) {
  const store = getSandboxStore();
  return buildReputationProfile(accountId, [...store.circles.values()], [...store.settlements.values()]);
}

export function getCircleTrustSummary(circle: SandboxCircle) {
  const completedPayments = circle.members.filter((member) => ["confirmed", "verified"].includes(member.contributionStatus)).length;
  return {
    level: trustLevelForCompletedPayments(completedPayments),
    completedPayments,
  };
}

export function getSandboxCircle(circleId: string) {
  return getSandboxStore().circles.get(circleId);
}

export function getCircleByInviteCode(inviteCode: string) {
  return [...getSandboxStore().circles.values()].find((circle) => circle.inviteCode.toLowerCase() === inviteCode.toLowerCase());
}

export function roleForAccount(circle: SandboxCircle, accountId: string): CircleRole | undefined {
  return circle.members.find((member) => member.accountId === accountId)?.role;
}

export function refreshCircleActivation(circle: SandboxCircle) {
  if (circle.status === "completed" || circle.status === "paused") return circle.status;
  const full = circle.members.length >= circle.targetMembers;
  if (circle.mode === "tracker") {
    circle.status = full ? "active" : "forming";
    return circle.status;
  }
  const depositsFunded = circle.members.every((member) => member.securityDepositStatus === "funded");
  const reserveReady = circle.protectionPolicy.type === "member_backed"
    || (
      circle.protectionPolicy.coverageStatus === "reserved"
      && circle.protectionPolicy.coverageRemaining >= circle.protectionPolicy.requiredCoverage
    );
  circle.status = full && depositsFunded && reserveReady ? "active" : "forming";
  return circle.status;
}

export function createSandboxCircle(input: {
  accountId: string;
  name: string;
  tradition: string;
  mode: CircleMode;
  journey: "new" | "existing";
  visibility: SandboxCircle["visibility"];
  goal: SavingsGoal;
  goalDescription: string;
  targetMembers: number;
  targetAmount: number;
  contribution: number;
  currency: SupportedCurrency;
  cadence: SandboxCircle["cadence"];
  currentRound: number;
  members: string[];
}) {
  const store = getSandboxStore();
  const account = getSandboxAccount(input.accountId);
  const baseId = slugFor(input.name);
  const id = store.circles.has(baseId) ? `${baseId}-${randomUUID().slice(0, 6)}` : baseId;
  const names = [account.name, ...input.members.filter((name) => name.trim() && name.toLowerCase() !== account.name.toLowerCase())];
  const createdAt = new Date().toISOString();
  const circle: SandboxCircle = {
    id,
    name: input.name.trim(),
    tradition: input.tradition,
    mode: input.mode,
    journey: input.journey,
    visibility: input.visibility,
    goal: input.goal,
    goalDescription: input.goalDescription.trim(),
    targetMembers: input.targetMembers,
    targetAmount: input.targetAmount,
    contribution: input.contribution,
    currency: input.currency,
    cadence: input.cadence,
    status: input.mode === "tracker" && names.length >= input.targetMembers ? "active" : "forming",
    currentRound: Math.max(1, Math.min(input.currentRound, names.length)),
    completedRounds: [],
    protectionPolicy: memberBackedPolicy(input.contribution, input.targetMembers),
    protectionClaims: [],
    nextDueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    organizerAccountId: account.id,
    inviteCode: `${initialsFor(input.name).slice(0, 2) || "CI"}-${randomUUID().replaceAll("-", "").slice(0, 6).toUpperCase()}`,
    createdAt,
    members: names.map((name, index) => ({
      id: `member_${randomUUID()}`,
      accountId: index === 0 ? account.id : undefined,
      name,
      initials: initialsFor(name),
      role: index === 0 ? "organizer" : "member",
      payoutPosition: index + 1,
      paymentRail: input.mode === "tracker" ? "Cash" : "Bank",
      contributionStatus: "awaiting",
      securityDepositStatus: input.mode === "protected" ? "due" : undefined,
      requiredDepositAmount: input.mode === "protected"
        ? requiredDepositAmount(index + 1, input.targetMembers, input.contribution)
        : undefined,
      securityDepositRemaining: 0,
      missedPayments: 0,
      arrearsStatus: "clear",
    })),
  };
  const rewardBudget = roundedMoney(circle.targetAmount * 0.02);
  postSandboxLedger({
    transactionType: "completion_reward_budget_funded",
    idempotencyKey: `reward:${circle.id}:budget-funded`,
    correlationId: circle.id,
    metadata: { circleId: circle.id, sandboxSponsor: true },
    postings: [
      { account: providerClearingAccount(circle.currency), direction: "debit", amountMinor: toMinor(rewardBudget) },
      { account: rewardBudgetAccount(circle.id, circle.currency), direction: "credit", amountMinor: toMinor(rewardBudget) },
    ],
  });
  store.circles.set(id, circle);
  store.activities.unshift({ id: `act_${randomUUID()}`, accountId: account.id, title: input.journey === "existing" ? `${circle.name} imported` : `${circle.name} created`, detail: `${circle.tradition} · ${circle.mode === "tracker" ? "Tracker" : "Protected"} mode`, category: "circle", occurredAt: createdAt });
  return circle;
}

export function joinSandboxCircle(inviteCode: string, accountId: string) {
  const circle = getCircleByInviteCode(inviteCode);
  if (!circle) return { error: "Invite not found" as const };
  const existing = circle.members.find((member) => member.accountId === accountId);
  if (existing) return { circle, member: existing, alreadyJoined: true };
  const account = getSandboxAccount(accountId);
  const openMember = circle.members.find((member) => !member.accountId && member.name.toLowerCase() === account.name.toLowerCase());
  if (!openMember && circle.members.length >= circle.targetMembers) return { error: "This circle is full" as const };
  const member: SandboxCircleMember = openMember ?? {
    id: `member_${randomUUID()}`,
    name: account.name,
    initials: initialsFor(account.name),
    role: "member",
    payoutPosition: circle.members.length + 1,
    paymentRail: circle.mode === "tracker" ? "Cash" : "Bank",
    contributionStatus: "awaiting",
    securityDepositStatus: circle.mode === "protected" ? "due" : undefined,
    requiredDepositAmount: circle.mode === "protected"
      ? requiredDepositAmount(circle.members.length + 1, circle.targetMembers, circle.contribution)
      : undefined,
    securityDepositRemaining: 0,
    missedPayments: 0,
    arrearsStatus: "clear",
  };
  member.accountId = account.id;
  member.securityDepositStatus ??= circle.mode === "protected" ? "due" : undefined;
  if (!openMember) circle.members.push(member);
  refreshCircleActivation(circle);
  const now = new Date().toISOString();
  getSandboxStore().activities.unshift({ id: `act_${randomUUID()}`, accountId, title: `Joined ${circle.name}`, detail: `${circle.mode === "tracker" ? "Tracker" : "Protected"} circle · Rules accepted`, category: "circle", occurredAt: now });
  return { circle, member, alreadyJoined: false };
}

export function joinDiscoverableCircle(circleId: string, accountId: string) {
  const circle = getSandboxCircle(circleId);
  if (!circle || circle.visibility !== "discoverable") return { error: "This circle is not open for matching", status: 404 } as const;
  if (circle.mode !== "protected") return { error: "Matched circles must use protected settlement", status: 409 } as const;
  const existing = circle.members.find((member) => member.accountId === accountId);
  if (existing) return { circle, member: existing, alreadyJoined: true, status: 200 } as const;
  if (circle.members.length >= circle.targetMembers) return { error: "This circle is now full", status: 409 } as const;
  const account = getSandboxAccount(accountId);
  const member: SandboxCircleMember = {
    id: `member_${randomUUID()}`,
    accountId,
    name: account.name,
    initials: initialsFor(account.name),
    role: "member",
    payoutPosition: circle.members.length + 1,
    paymentRail: "Wallet",
    contributionStatus: "awaiting",
    securityDepositStatus: "due",
    requiredDepositAmount: requiredDepositAmount(circle.members.length + 1, circle.targetMembers, circle.contribution),
    securityDepositRemaining: 0,
    missedPayments: 0,
    arrearsStatus: "clear",
  };
  circle.members.push(member);
  refreshCircleActivation(circle);
  const now = new Date().toISOString();
  const store = getSandboxStore();
  store.activities.unshift({ id: `act_${randomUUID()}`, accountId, title: `Joined ${circle.name}`, detail: `${circle.goal} · Goal-matched circle`, category: "circle", occurredAt: now });
  store.notifications.unshift({ id: `note_${randomUUID()}`, accountId, title: "You joined a goal-matched circle", detail: `${circle.name} is now in your circles. Review its schedule and payout order.`, kind: "success", read: false, createdAt: now });
  return { circle, member, alreadyJoined: false, status: 201 } as const;
}

export function fundSandboxSecurityDeposit(input: { accountId: string; circleId: string }) {
  const store = getSandboxStore();
  const circle = getSandboxCircle(input.circleId);
  if (!circle) return { error: "Circle not found", status: 404 } as const;
  if (circle.mode !== "protected") return { error: "This legacy circle does not use wallet security deposits", status: 409 } as const;
  const member = circle.members.find((item) => item.accountId === input.accountId);
  if (!member) return { error: "You are not a member of this circle", status: 403 } as const;
  if (member.securityDepositStatus === "funded") return { error: "Your security deposit is already funded", status: 409 } as const;
  const depositAmount = member.requiredDepositAmount ?? requiredDepositAmount(
    member.payoutPosition,
    circle.targetMembers,
    circle.contribution,
  );
  const balance = syncWalletProjection(input.accountId, circle.currency);
  if (balance < depositAmount) return { error: `Add ${formatMoney(depositAmount - balance, circle.currency, 2)} more to fund the position-sensitive security deposit`, status: 409 } as const;
  postSandboxLedger({
    transactionType: "security_deposit_funded",
    idempotencyKey: `circle:${circle.id}:member:${member.id}:security-deposit:${member.missedPayments ?? 0}`,
    correlationId: circle.id,
    metadata: { accountId: input.accountId, circleId: circle.id },
    postings: [
      { account: userAvailableAccount(input.accountId, circle.currency), direction: "debit", amountMinor: toMinor(depositAmount) },
      { account: userDepositAccount(input.accountId, circle.id, circle.currency), direction: "credit", amountMinor: toMinor(depositAmount) },
    ],
  });
  syncWalletProjection(input.accountId, circle.currency);
  member.securityDepositStatus = "funded";
  member.requiredDepositAmount = depositAmount;
  member.securityDepositRemaining = depositAmount;
  refreshCircleActivation(circle);
  const createdAt = new Date().toISOString();
  store.activities.unshift({ id: `act_${randomUUID()}`, accountId: input.accountId, title: "Security deposit funded", detail: `${circle.name} · Position ${member.payoutPosition} · Refundable if unused`, amount: formatMoney(depositAmount, circle.currency, 2), category: "circle", occurredAt: createdAt });
  store.notifications.unshift({ id: `note_${randomUUID()}`, accountId: input.accountId, title: "Security deposit protected", detail: `${formatMoney(depositAmount, circle.currency, 2)} is held separately for ${circle.name}.`, kind: "success", read: false, createdAt });
  return { balances: getWalletBalances(input.accountId), securityDepositStatus: member.securityDepositStatus, createdAt };
}

export function reserveSandboxProtectionCoverage(input: {
  accountId: string;
  circleId: string;
  guarantorName: string;
  coverageLimit?: number;
}) {
  const circle = getSandboxCircle(input.circleId);
  if (!circle) return { error: "Circle not found", status: 404 } as const;
  if (circle.organizerAccountId !== input.accountId) {
    return { error: "Only the organizer can request sandbox reserve coverage", status: 403 } as const;
  }
  if (circle.mode !== "protected" || circle.completedRounds.length > 0 || circle.status === "completed") {
    return { error: "Protection coverage must be reserved before the first round begins", status: 409 } as const;
  }
  const guarantorName = input.guarantorName.trim();
  if (guarantorName.length < 3 || guarantorName.length > 100) {
    return { error: "Enter the named protection provider", status: 400 } as const;
  }
  const requiredCoverage = roundedMoney(circle.contribution * circle.targetMembers);
  const coverageLimit = roundedMoney(input.coverageLimit ?? requiredCoverage);
  if (coverageLimit < requiredCoverage) {
    return {
      error: `Reserve at least ${formatMoney(requiredCoverage, circle.currency, 2)} before activation`,
      status: 409,
    } as const;
  }

  ensureProtectionCapital(circle, coverageLimit);
  circle.protectionPolicy = {
    type: "reserve_backed",
    label: "Payout Guaranteed",
    payoutGuaranteed: true,
    depositRounds: 3,
    earlySlotRule: "underwritten",
    gracePeriodDays: 3,
    retryScheduleDays: [1, 3],
    guarantorName,
    requiredCoverage,
    coverageLimit,
    coverageRemaining: coverageLimit,
    coverageStatus: "reserved",
  };
  refreshCircleActivation(circle);
  return { circle, protectionPolicy: circle.protectionPolicy, status: 200 } as const;
}

export function coverMissedSandboxContribution(input: { circleId: string; memberId: string }) {
  const circle = getSandboxCircle(input.circleId);
  if (!circle) return { error: "Circle not found", status: 404 } as const;
  if (circle.mode !== "protected" || circle.status === "completed") {
    return { error: "This circle cannot process payout protection", status: 409 } as const;
  }
  const member = circle.members.find((item) => item.id === input.memberId);
  if (!member) return { error: "Member not found", status: 404 } as const;

  const existingClaim = circle.protectionClaims.find(
    (claim) => claim.memberId === member.id && claim.round === circle.currentRound,
  );
  if (existingClaim) return { circle, claim: existingClaim, idempotentReplay: true, status: 200 } as const;
  if (member.contributionStatus === "verified") {
    return { error: "This contribution is already covered", status: 409 } as const;
  }

  const now = new Date().toISOString();
  member.missedPayments = (member.missedPayments ?? 0) + 1;

  if (member.securityDepositStatus === "funded" && (member.securityDepositRemaining ?? 0) >= circle.contribution) {
    if (!member.accountId) return { error: "Funded member account is missing", status: 409 } as const;
    postSandboxLedger({
      transactionType: "security_deposit_claimed",
      idempotencyKey: `circle:${circle.id}:round:${circle.currentRound}:member:${member.id}:deposit-claim`,
      correlationId: `${circle.id}:${circle.currentRound}`,
      metadata: { circleId: circle.id, memberId: member.id, round: circle.currentRound },
      postings: [
        { account: userDepositAccount(member.accountId, circle.id, circle.currency), direction: "debit", amountMinor: toMinor(circle.contribution) },
        { account: roundPotAccount(circle.id, circle.currentRound, circle.currency), direction: "credit", amountMinor: toMinor(circle.contribution) },
      ],
    });
    member.securityDepositRemaining = roundedMoney((member.securityDepositRemaining ?? 0) - circle.contribution);
    member.securityDepositStatus = member.securityDepositRemaining > 0 ? "funded" : "used";
    member.arrearsStatus = "deposit_used";
    member.contributionStatus = "verified";
    circle.protectionPolicy.coverageRemaining = roundedMoney(
      Math.max(0, circle.protectionPolicy.coverageRemaining - circle.contribution),
    );
    const roundResult = advanceProtectedCircleIfReady(circle);
    return { circle, source: "member_deposit" as const, roundResult, idempotentReplay: false, status: 200 } as const;
  }

  if (
    circle.protectionPolicy.type === "reserve_backed"
    && circle.protectionPolicy.coverageStatus === "reserved"
    && circle.protectionPolicy.coverageRemaining >= circle.contribution
  ) {
    const claim: ProtectionClaim = {
      id: `protection_claim_${randomUUID()}`,
      memberId: member.id,
      round: circle.currentRound,
      amount: circle.contribution,
      status: "recovery_due",
      createdAt: now,
    };
    circle.protectionClaims.push(claim);
    ensureProtectionCapital(circle, circle.protectionPolicy.coverageLimit);
    postSandboxLedger({
      transactionType: "protection_claim_paid",
      idempotencyKey: `protection:${circle.id}:${circle.currentRound}:${member.id}`,
      correlationId: `${circle.id}:${circle.currentRound}`,
      metadata: { circleId: circle.id, memberId: member.id, claimId: claim.id },
      postings: [
        { account: protectionCapitalAccount(circle.id, circle.currency), direction: "debit", amountMinor: toMinor(circle.contribution) },
        { account: roundPotAccount(circle.id, circle.currentRound, circle.currency), direction: "credit", amountMinor: toMinor(circle.contribution) },
      ],
    });
    circle.protectionPolicy.coverageRemaining = roundedMoney(
      circle.protectionPolicy.coverageRemaining - circle.contribution,
    );
    if (circle.protectionPolicy.coverageRemaining === 0) circle.protectionPolicy.coverageStatus = "exhausted";
    member.arrearsStatus = "recovery_due";
    member.contributionStatus = "verified";
    circle.status = "active";
    const roundResult = advanceProtectedCircleIfReady(circle);
    return { circle, claim, source: "protection_reserve" as const, roundResult, idempotentReplay: false, status: 200 } as const;
  }

  member.contributionStatus = "late";
  member.arrearsStatus = "recovery_due";
  circle.status = "paused";
  return {
    circle,
    error: "Available protection is exhausted. The circle is paused before an underfunded payout.",
    status: 409,
  } as const;
}

export function recordPayoutPreference(input: {
  accountId: string;
  circleId: string;
  preferredPosition: number;
  reason: string;
}) {
  const circle = getSandboxCircle(input.circleId);
  if (!circle) return { error: "Circle not found", status: 404 } as const;
  const member = circle.members.find((item) => item.accountId === input.accountId);
  if (!member) return { error: "You are not a member of this circle", status: 403 } as const;
  if (circle.status === "completed") return { error: "This circle is already complete", status: 409 } as const;
  if (!Number.isInteger(input.preferredPosition) || input.preferredPosition < 1 || input.preferredPosition > circle.targetMembers) {
    return { error: `Choose a payout position from 1 to ${circle.targetMembers}`, status: 400 } as const;
  }
  if (input.preferredPosition < circle.currentRound) {
    return { error: `Choose the current round or a future position from ${circle.currentRound} to ${circle.targetMembers}`, status: 400 } as const;
  }
  const reason = input.reason.trim();
  if (reason.length < 10 || reason.length > 300) {
    return { error: "Explain your reason in 10 to 300 characters", status: 400 } as const;
  }

  const submittedAt = new Date().toISOString();
  member.payoutPreference = {
    preferredPosition: input.preferredPosition,
    reason,
    submittedAt,
    status: "recorded",
  };
  const store = getSandboxStore();
  store.activities.unshift({
    id: `act_${randomUUID()}`,
    accountId: input.accountId,
    title: "Payout preference recorded",
    detail: `${circle.name} · Preferred position ${input.preferredPosition} · Reference only`,
    category: "circle",
    occurredAt: submittedAt,
  });
  store.notifications.unshift({
    id: `note_${randomUUID()}`,
    accountId: input.accountId,
    title: "Your payout preference was saved",
    detail: `Your request for position ${input.preferredPosition} is visible to the organizer. The agreed rotation has not changed.`,
    kind: "information",
    read: false,
    createdAt: submittedAt,
  });
  if (circle.organizerAccountId !== input.accountId) {
    store.notifications.unshift({
      id: `note_${randomUUID()}`,
      accountId: circle.organizerAccountId,
      title: `${member.name} shared a payout preference`,
      detail: `Preferred position ${input.preferredPosition} in ${circle.name}. This is for reference and does not change the agreed order.`,
      kind: "information",
      read: false,
      createdAt: submittedAt,
    });
  }
  return { circle, member, preference: member.payoutPreference, status: 200 } as const;
}

export function updateTrackerContribution(input: { circleId: string; accountId: string; memberId: string; action: "report" | "confirm" }) {
  const circle = getSandboxCircle(input.circleId);
  if (!circle) return { error: "Circle not found", status: 404 } as const;
  if (circle.mode !== "tracker") return { error: "Protected-circle payments can only be verified by settlement", status: 409 } as const;
  const actingMember = circle.members.find((member) => member.accountId === input.accountId);
  const target = circle.members.find((member) => member.id === input.memberId);
  if (!actingMember || !target) return { error: "Membership not found", status: 403 } as const;
  const now = new Date().toISOString();
  if (input.action === "report") {
    if (actingMember.id !== target.id) return { error: "Members can only report their own payment", status: 403 } as const;
    if (!["awaiting", "late"].includes(target.contributionStatus)) return { error: "This contribution has already been reported", status: 409 } as const;
    target.contributionStatus = "reported";
    target.reportedAt = now;
    getSandboxStore().notifications.unshift({ id: `note_${randomUUID()}`, accountId: circle.organizerAccountId, title: `${target.name} reported a contribution`, detail: `Check receipt before confirming ${circle.name}.`, kind: "information", read: false, createdAt: now });
  } else {
    if (actingMember.role !== "organizer") return { error: "Only the organizer can confirm an off-platform payment", status: 403 } as const;
    if (target.contributionStatus !== "reported") return { error: "Only reported payments can be confirmed", status: 409 } as const;
    target.contributionStatus = "confirmed";
    target.confirmedAt = now;
  }
  getSandboxStore().activities.unshift({ id: `act_${randomUUID()}`, accountId: input.accountId, title: input.action === "report" ? "Contribution reported" : `${target.name}'s contribution confirmed`, detail: `${circle.name} · Off-platform payment`, amount: `£${circle.contribution}`, category: "contribution", occurredAt: now });
  return { circle, member: target, status: 200 } as const;
}

export function queueSandboxReminders(circleId: string, accountId: string) {
  const circle = getSandboxCircle(circleId);
  if (!circle) return { error: "Circle not found", status: 404 } as const;
  if (roleForAccount(circle, accountId) !== "organizer") return { error: "Only the organizer can send reminders", status: 403 } as const;
  const awaiting = circle.members.filter((member) => ["awaiting", "late"].includes(member.contributionStatus));
  const now = new Date().toISOString();
  getSandboxStore().notifications.unshift({ id: `note_${randomUUID()}`, accountId, title: `${awaiting.length} reminders queued`, detail: `${circle.name} · Sandbox reminder preview`, kind: "success", read: false, createdAt: now });
  getSandboxStore().activities.unshift({ id: `act_${randomUUID()}`, accountId, title: "Contribution reminders queued", detail: `${circle.name} · ${awaiting.length} members`, category: "circle", occurredAt: now });
  return { queued: awaiting.length, schedule: ["7 days before", "2 days before", "On the due date"], status: 200 } as const;
}

export function settleSandboxContribution(input: { providerEventId: string; paymentSessionId: string; circleId: string; accountId: string; amount: number; currency: string }) {
  const store = getSandboxStore();
  const existingId = store.settlementByEvent.get(input.providerEventId);
  if (existingId) return { record: store.settlements.get(existingId)!, idempotentReplay: true };
  const createdAt = new Date().toISOString();
  const times = [0, 18, 31, 46].map((seconds) => new Date(Date.now() + seconds * 1000).toISOString());
  const record: SettlementRecord = {
    ...input,
    id: `settlement_${randomUUID()}`,
    status: "settled",
    simulatedTransactionHash: `0x${createHash("sha256").update(input.providerEventId).digest("hex")}`,
    createdAt,
    steps: [
      { key: "payment_confirmed", label: "Bank payment confirmed", detail: "The sandbox payment partner matched your reference.", completedAt: times[0] },
      { key: "converted", label: "Converted for settlement", detail: "The local-currency amount was represented as test settlement funds.", completedAt: times[1] },
      { key: "account_funded", label: "Protected account funded", detail: "Funds reached your simulated user-controlled account.", completedAt: times[2] },
      { key: "contribution_recorded", label: "Contribution recorded", detail: "The simulated sponsored transaction completed the circle contribution.", completedAt: times[3] },
    ],
  };
  store.settlements.set(record.id, record);
  store.settlementByEvent.set(input.providerEventId, record.id);
  const circle = getSandboxCircle(input.circleId);
  const member = circle?.members.find((item) => item.accountId === input.accountId);
  if (circle?.mode === "protected" && member) {
    postSandboxLedger({
      transactionType: "provider_circle_contribution",
      idempotencyKey: `provider:sandbox:event:${input.providerEventId}`,
      externalReference: input.providerEventId,
      correlationId: `${circle.id}:${circle.currentRound}`,
      metadata: { settlementId: record.id, circleId: circle.id, memberId: member.id },
      postings: [
        {
          account: ledgerAccount({
            id: `asset:provider:sandbox-clearing:${circle.currency}`,
            ownerType: "provider",
            ownerId: "sandbox",
            accountType: "asset",
            purpose: "clearing",
            currency: circle.currency,
          }),
          direction: "debit",
          amountMinor: toMinor(input.amount),
        },
        { account: roundPotAccount(circle.id, circle.currentRound, circle.currency), direction: "credit", amountMinor: toMinor(input.amount) },
      ],
    });
    member.contributionStatus = "verified";
    member.reportedAt = createdAt;
    member.confirmedAt = createdAt;
    advanceProtectedCircleIfReady(circle);
  }
  store.activities.unshift({ id: `act_${randomUUID()}`, accountId: input.accountId, title: "Round 3 contribution recorded", detail: `${circle?.name ?? "Family goals"} · Sandbox bank transfer`, amount: `£${input.amount}`, category: "contribution", occurredAt: createdAt });
  store.notifications.unshift({ id: `note_${randomUUID()}`, accountId: input.accountId, title: "Your contribution is complete", detail: `£${input.amount} was recorded for ${circle?.name ?? "Family goals"}.`, kind: "success", read: false, createdAt });
  return { record, idempotentReplay: false };
}

export function advanceProtectedCircleIfReady(circle: SandboxCircle) {
  if (circle.mode !== "protected" || circle.status === "paused" || circle.status === "completed") return { advanced: false } as const;
  if (circle.members.length < circle.targetMembers) return { advanced: false } as const;
  if (!circle.members.every((member) => member.contributionStatus === "verified")) return { advanced: false } as const;

  const store = getSandboxStore();
  const now = new Date().toISOString();
  const round = circle.currentRound;
  const recipient = circle.members.find((member) => member.payoutPosition === round);
  const recipientAccount = recipient?.accountId
    ? userAvailableAccount(recipient.accountId, circle.currency)
    : ledgerAccount({
      id: `liability:circle:${circle.id}:unclaimed-payout:${round}:${circle.currency}`,
      ownerType: "circle",
      ownerId: circle.id,
      accountType: "liability",
      purpose: `unclaimed-payout:${round}`,
      currency: circle.currency,
    });
  postSandboxLedger({
    transactionType: "circle_round_payout",
    idempotencyKey: `circle:${circle.id}:round:${round}:payout`,
    correlationId: `${circle.id}:${round}`,
    metadata: { circleId: circle.id, round, recipientMemberId: recipient?.id ?? "unassigned" },
    postings: [
      { account: roundPotAccount(circle.id, round, circle.currency), direction: "debit", amountMinor: toMinor(circle.targetAmount) },
      { account: recipientAccount, direction: "credit", amountMinor: toMinor(circle.targetAmount) },
    ],
  });
  if (recipient?.accountId) {
    syncWalletProjection(recipient.accountId, circle.currency);
    store.activities.unshift({
      id: `act_${randomUUID()}`,
      accountId: recipient.accountId,
      title: `Round ${round} payout received`,
      detail: `${circle.name} · Paid to your wallet`,
      amount: formatMoney(circle.targetAmount, circle.currency, 2),
      category: "payout",
      occurredAt: now,
    });
    store.notifications.unshift({
      id: `note_${randomUUID()}`,
      accountId: recipient.accountId,
      title: "Your circle payout is ready",
      detail: `${formatMoney(circle.targetAmount, circle.currency, 2)} from ${circle.name} is now in your wallet.`,
      kind: "success",
      read: false,
      createdAt: now,
    });
  }
  if (!circle.completedRounds.includes(round)) circle.completedRounds.push(round);

  if (round < circle.targetMembers) {
    circle.currentRound += 1;
    circle.status = "active";
    circle.nextDueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    for (const member of circle.members) {
      member.contributionStatus = "awaiting";
      delete member.reportedAt;
      delete member.confirmedAt;
    }
    return { advanced: true, completed: false, paidAccountId: recipient?.accountId } as const;
  }

  circle.status = "completed";
  circle.completedAt = now;
  if (circle.protectionPolicy.type === "reserve_backed" && circle.protectionPolicy.coverageStatus === "reserved") {
    circle.protectionPolicy.coverageStatus = "released";
  }
  const finalMember = circle.members.find((member) => member.payoutPosition === circle.targetMembers);
  const completionReward = roundedMoney(circle.targetAmount * 0.02);
  circle.completionReward = completionReward;

  for (const member of circle.members) {
    const refundableDeposit = member.securityDepositRemaining ?? 0;
    if (!member.accountId || member.securityDepositStatus !== "funded" || refundableDeposit <= 0) continue;
    postSandboxLedger({
      transactionType: "security_deposit_refunded",
      idempotencyKey: `circle:${circle.id}:member:${member.id}:security-deposit-refund`,
      correlationId: circle.id,
      metadata: { circleId: circle.id, memberId: member.id },
      postings: [
        { account: userDepositAccount(member.accountId, circle.id, circle.currency), direction: "debit", amountMinor: toMinor(refundableDeposit) },
        { account: userAvailableAccount(member.accountId, circle.currency), direction: "credit", amountMinor: toMinor(refundableDeposit) },
      ],
    });
    syncWalletProjection(member.accountId, circle.currency);
    member.securityDepositStatus = "refunded";
    member.securityDepositRemaining = 0;
    store.activities.unshift({
      id: `act_${randomUUID()}`,
      accountId: member.accountId,
      title: "Security deposit returned",
      detail: `${circle.name} completed with no claim against your deposit.`,
      amount: formatMoney(refundableDeposit, circle.currency, 2),
      category: "account",
      occurredAt: now,
    });
  }

  if (finalMember?.accountId) {
    ensureRewardBudget(circle, completionReward);
    postSandboxLedger({
      transactionType: "completion_reward",
      idempotencyKey: `reward:${circle.id}:completion`,
      correlationId: circle.id,
      metadata: { circleId: circle.id, memberId: finalMember.id },
      postings: [
        { account: rewardBudgetAccount(circle.id, circle.currency), direction: "debit", amountMinor: toMinor(completionReward) },
        { account: userAvailableAccount(finalMember.accountId, circle.currency), direction: "credit", amountMinor: toMinor(completionReward) },
      ],
    });
    syncWalletProjection(finalMember.accountId, circle.currency);
    store.activities.unshift({
      id: `act_${randomUUID()}`,
      accountId: finalMember.accountId,
      title: "Last-position reward received",
      detail: `${circle.name} · 2% completion reward funded by The Circle`,
      amount: formatMoney(completionReward, circle.currency, 2),
      category: "payout",
      occurredAt: now,
    });
    store.notifications.unshift({
      id: `note_${randomUUID()}`,
      accountId: finalMember.accountId,
      title: "You earned the completion reward",
      detail: `${formatMoney(completionReward, circle.currency, 2)} was added because you completed the last payout position.`,
      kind: "success",
      read: false,
      createdAt: now,
    });
  }

  return {
    advanced: true,
    completed: true,
    paidAccountId: recipient?.accountId,
    rewardedAccountId: finalMember?.accountId,
    completionReward,
  } as const;
}

export function getSettlementForAccount(settlementId: string, accountId: string) {
  const record = getSandboxStore().settlements.get(settlementId);
  return record?.accountId === accountId ? record : undefined;
}

export function attachGiwaContribution(settlementId: string, accountId: string, onchain: GiwaContributionRecord) {
  const record = getSettlementForAccount(settlementId, accountId);
  if (!record) return undefined;
  record.onchain = onchain;
  return record;
}
