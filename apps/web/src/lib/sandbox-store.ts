import { createHash, randomUUID } from "node:crypto";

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
  reportedAt?: string;
  confirmedAt?: string;
};

export type SandboxCircle = {
  id: string;
  name: string;
  tradition: string;
  mode: CircleMode;
  journey: "new" | "existing";
  contribution: number;
  currency: "GBP";
  cadence: "weekly" | "fortnightly" | "monthly";
  currentRound: number;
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

type SandboxStore = {
  accounts: Map<string, SandboxAccount>;
  circles: Map<string, SandboxCircle>;
  settlements: Map<string, SettlementRecord>;
  settlementByEvent: Map<string, string>;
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
    contribution: 100,
    currency: "GBP",
    cadence: "monthly",
    currentRound: 3,
    nextDueDate: "2026-07-28T17:00:00.000Z",
    organizerAccountId: "demo_sarah",
    inviteCode: "FG-7K4P2Q",
    createdAt: "2026-05-29T17:30:00.000Z",
    members: [
      { id: "member_mide", accountId: account.id, name: "Mide", initials: "MO", role: "member", payoutPosition: 4, paymentRail: "Bank", contributionStatus: "awaiting" },
      { id: "member_sarah", accountId: "demo_sarah", name: "Sarah", initials: "SA", role: "organizer", payoutPosition: 2, paymentRail: "Bank", contributionStatus: "verified", confirmedAt: "2026-07-20T09:40:00.000Z" },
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
    contribution: 50,
    currency: "GBP",
    cadence: "weekly",
    currentRound: 4,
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
  return globalThis.circleSandboxStore;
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
  contribution: number;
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
    contribution: input.contribution,
    currency: "GBP",
    cadence: input.cadence,
    currentRound: Math.max(1, Math.min(input.currentRound, names.length)),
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
  const member: SandboxCircleMember = openMember ?? {
    id: `member_${randomUUID()}`,
    name: account.name,
    initials: initialsFor(account.name),
    role: "member",
    payoutPosition: circle.members.length + 1,
    paymentRail: circle.mode === "tracker" ? "Cash" : "Bank",
    contributionStatus: "awaiting",
  };
  member.accountId = account.id;
  if (!openMember) circle.members.push(member);
  const now = new Date().toISOString();
  getSandboxStore().activities.unshift({ id: `act_${randomUUID()}`, accountId, title: `Joined ${circle.name}`, detail: `${circle.mode === "tracker" ? "Tracker" : "Protected"} circle · Rules accepted`, category: "circle", occurredAt: now });
  return { circle, member, alreadyJoined: false };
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
  }
  store.activities.unshift({ id: `act_${randomUUID()}`, accountId: input.accountId, title: "Round 3 contribution recorded", detail: `${circle?.name ?? "Family goals"} · Sandbox bank transfer`, amount: `£${input.amount}`, category: "contribution", occurredAt: createdAt });
  store.notifications.unshift({ id: `note_${randomUUID()}`, accountId: input.accountId, title: "Your contribution is complete", detail: `£${input.amount} was recorded for ${circle?.name ?? "Family goals"}.`, kind: "success", read: false, createdAt });
  return { record, idempotentReplay: false };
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
