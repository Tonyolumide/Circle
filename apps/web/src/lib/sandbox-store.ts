import { createHash, randomUUID } from "node:crypto";
import { formatMoney, type SupportedCurrency } from "@/lib/currency";
import type { SavingsGoal } from "@/lib/circle-goals";
import { getSandboxSwapQuote } from "@/lib/wallet-fx";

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
  status: "forming" | "active" | "completed";
  currentRound: number;
  completedRounds: number[];
  completedAt?: string;
  completionReward?: number;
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
  settlements: Map<string, SettlementRecord>;
  settlementByEvent: Map<string, string>;
  activities: ActivityRecord[];
  notifications: NotificationRecord[];
};

export type SandboxStoreSnapshot = {
  version: 1;
  accounts: [string, SandboxAccount][];
  circles: [string, SandboxCircle][];
  walletBalances: [string, number][];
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
  for (const circle of globalThis.circleSandboxStore.circles.values()) {
    circle.status ??= circle.members.length < circle.targetMembers ? "forming" : "active";
    circle.completedRounds ??= [];
  }
  return globalThis.circleSandboxStore;
}

export function snapshotSandboxStore(): SandboxStoreSnapshot {
  const store = getSandboxStore();
  return {
    version: 1,
    accounts: [...store.accounts.entries()],
    circles: [...store.circles.entries()],
    walletBalances: [...store.walletBalances.entries()],
    settlements: [...store.settlements.entries()],
    settlementByEvent: [...store.settlementByEvent.entries()],
    activities: store.activities,
    notifications: store.notifications,
  };
}

export function restoreSandboxStore(snapshot: SandboxStoreSnapshot) {
  if (snapshot.version !== 1) throw new Error("Unsupported sandbox data version");
  globalThis.circleSandboxStore = {
    accounts: new Map(snapshot.accounts),
    circles: new Map(snapshot.circles),
    walletBalances: new Map(snapshot.walletBalances),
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
    payoutPreferences,
  };
}

function walletBalanceKey(accountId: string, currency: SupportedCurrency) {
  return `${accountId}:${currency}`;
}

function roundedMoney(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function getWalletBalances(accountId: string) {
  return Object.fromEntries(
    (["GBP", "NGN", "USD", "EUR"] as SupportedCurrency[]).map((currency) => [
      currency,
      getSandboxStore().walletBalances.get(walletBalanceKey(accountId, currency)) ?? 0,
    ]),
  ) as Record<SupportedCurrency, number>;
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
  const key = walletBalanceKey(input.accountId, input.currency);
  const balance = roundedMoney((store.walletBalances.get(key) ?? 0) + input.amount);
  store.walletBalances.set(key, balance);
  const createdAt = new Date().toISOString();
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
  const key = walletBalanceKey(input.accountId, input.currency);
  const currentBalance = store.walletBalances.get(key) ?? 0;
  if (currentBalance < input.amount) {
    return { error: "Your wallet balance is too low for this transfer", status: 409 } as const;
  }
  const balance = roundedMoney(currentBalance - input.amount);
  store.walletBalances.set(key, balance);
  const createdAt = new Date().toISOString();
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
  const sourceKey = walletBalanceKey(input.accountId, input.from);
  const targetKey = walletBalanceKey(input.accountId, input.to);
  const sourceBalance = store.walletBalances.get(sourceKey) ?? 0;
  if (sourceBalance < input.amount) {
    return { error: `Your ${input.from} balance is too low for this swap`, status: 409 } as const;
  }

  const quote = getSandboxSwapQuote(input.from, input.to, input.amount);
  const nextSourceBalance = roundedMoney(sourceBalance - input.amount);
  const nextTargetBalance = roundedMoney((store.walletBalances.get(targetKey) ?? 0) + quote.targetAmount);
  store.walletBalances.set(sourceKey, nextSourceBalance);
  store.walletBalances.set(targetKey, nextTargetBalance);

  const createdAt = new Date().toISOString();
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
  if (member.contributionStatus === "verified") return { error: "Your contribution for this round is already complete", status: 409 } as const;
  const key = walletBalanceKey(input.accountId, circle.currency);
  const currentBalance = store.walletBalances.get(key) ?? 0;
  if (currentBalance < circle.contribution) {
    return { error: `Add at least ${formatMoney(roundedMoney(circle.contribution - currentBalance), circle.currency, 2)} more to your wallet first`, status: 409 } as const;
  }
  const balance = roundedMoney(currentBalance - circle.contribution);
  store.walletBalances.set(key, balance);
  const createdAt = new Date().toISOString();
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
    status: names.length >= input.targetMembers ? "active" : "forming",
    currentRound: Math.max(1, Math.min(input.currentRound, names.length)),
    completedRounds: [],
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
    })),
  };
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
  };
  member.accountId = account.id;
  member.securityDepositStatus ??= circle.mode === "protected" ? "due" : undefined;
  if (!openMember) circle.members.push(member);
  if (circle.members.length >= circle.targetMembers) circle.status = "active";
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
  };
  circle.members.push(member);
  if (circle.members.length >= circle.targetMembers) circle.status = "active";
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
  const key = walletBalanceKey(input.accountId, circle.currency);
  const balance = store.walletBalances.get(key) ?? 0;
  if (balance < circle.contribution) return { error: `Add ${formatMoney(circle.contribution - balance, circle.currency, 2)} more to fund the refundable security deposit`, status: 409 } as const;
  store.walletBalances.set(key, roundedMoney(balance - circle.contribution));
  member.securityDepositStatus = "funded";
  const createdAt = new Date().toISOString();
  store.activities.unshift({ id: `act_${randomUUID()}`, accountId: input.accountId, title: "Security deposit funded", detail: `${circle.name} · Refundable if unused`, amount: formatMoney(circle.contribution, circle.currency, 2), category: "circle", occurredAt: createdAt });
  store.notifications.unshift({ id: `note_${randomUUID()}`, accountId: input.accountId, title: "Security deposit protected", detail: `${formatMoney(circle.contribution, circle.currency, 2)} is held separately for ${circle.name}.`, kind: "success", read: false, createdAt });
  return { balances: getWalletBalances(input.accountId), securityDepositStatus: member.securityDepositStatus, createdAt };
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
    member.contributionStatus = "verified";
    member.reportedAt = createdAt;
    member.confirmedAt = createdAt;
    advanceProtectedCircleIfReady(circle);
  }
  store.activities.unshift({ id: `act_${randomUUID()}`, accountId: input.accountId, title: "Round 3 contribution recorded", detail: `${circle?.name ?? "Family goals"} · Sandbox bank transfer`, amount: `£${input.amount}`, category: "contribution", occurredAt: createdAt });
  store.notifications.unshift({ id: `note_${randomUUID()}`, accountId: input.accountId, title: "Your contribution is complete", detail: `£${input.amount} was recorded for ${circle?.name ?? "Family goals"}.`, kind: "success", read: false, createdAt });
  return { record, idempotentReplay: false };
}

function creditWallet(accountId: string, currency: SupportedCurrency, amount: number) {
  const store = getSandboxStore();
  const key = walletBalanceKey(accountId, currency);
  store.walletBalances.set(key, roundedMoney((store.walletBalances.get(key) ?? 0) + amount));
}

export function advanceProtectedCircleIfReady(circle: SandboxCircle) {
  if (circle.mode !== "protected" || circle.status === "completed") return { advanced: false } as const;
  if (circle.members.length < circle.targetMembers) return { advanced: false } as const;
  if (!circle.members.every((member) => member.contributionStatus === "verified")) return { advanced: false } as const;

  const store = getSandboxStore();
  const now = new Date().toISOString();
  const round = circle.currentRound;
  const recipient = circle.members.find((member) => member.payoutPosition === round);
  if (recipient?.accountId) {
    creditWallet(recipient.accountId, circle.currency, circle.targetAmount);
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
  const finalMember = circle.members.find((member) => member.payoutPosition === circle.targetMembers);
  const completionReward = roundedMoney(circle.targetAmount * 0.02);
  circle.completionReward = completionReward;

  for (const member of circle.members) {
    if (!member.accountId || member.securityDepositStatus !== "funded") continue;
    creditWallet(member.accountId, circle.currency, circle.contribution);
    member.securityDepositStatus = "refunded";
    store.activities.unshift({
      id: `act_${randomUUID()}`,
      accountId: member.accountId,
      title: "Security deposit returned",
      detail: `${circle.name} completed with no claim against your deposit.`,
      amount: formatMoney(circle.contribution, circle.currency, 2),
      category: "account",
      occurredAt: now,
    });
  }

  if (finalMember?.accountId) {
    creditWallet(finalMember.accountId, circle.currency, completionReward);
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
