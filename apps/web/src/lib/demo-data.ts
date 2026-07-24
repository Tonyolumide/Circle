export type MemberStatus = "paid" | "due" | "scheduled";

export type CircleMember = {
  initials: string;
  name: string;
  status: MemberStatus;
  payoutPosition: number;
  paymentRail: "Bank" | "Card" | "Mobile money" | "Wallet";
};

export type CircleSummary = {
  id: string;
  name: string;
  contribution: number;
  currency: "GBP";
  cadence: string;
  memberCount: number;
  currentRound: number;
  totalRounds: number;
  nextDueDate: string;
  nextRecipient: string;
  pot: number;
  members: CircleMember[];
};

export const demoCircle: CircleSummary = {
  id: "family-goals",
  name: "Family goals",
  contribution: 100,
  currency: "GBP",
  cadence: "Monthly",
  memberCount: 6,
  currentRound: 2,
  totalRounds: 6,
  nextDueDate: "28 July 2026",
  nextRecipient: "Sarah",
  pot: 600,
  members: [
    { initials: "MO", name: "Mide", status: "due", payoutPosition: 4, paymentRail: "Bank" },
    { initials: "SA", name: "Sarah", status: "paid", payoutPosition: 2, paymentRail: "Bank" },
    { initials: "DA", name: "Daniel", status: "paid", payoutPosition: 1, paymentRail: "Card" },
    { initials: "AI", name: "Aisha", status: "scheduled", payoutPosition: 3, paymentRail: "Mobile money" },
    { initials: "KO", name: "Kofi", status: "scheduled", payoutPosition: 5, paymentRail: "Wallet" },
    { initials: "AM", name: "Amara", status: "scheduled", payoutPosition: 6, paymentRail: "Bank" },
  ],
};

export function formatMoney(amount: number, currency = "GBP") {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}
