import assert from "node:assert/strict";
import test from "node:test";
import { buildReputationProfile } from "../src/lib/reputation";
import type { SandboxCircle, SettlementRecord } from "../src/lib/sandbox-store";

function circle(input: {
  id: string;
  status: SandboxCircle["status"];
  completedRounds: number[];
  missedPayments?: number;
  arrearsStatus?: "clear" | "deposit_used" | "recovery_due";
  organizer?: boolean;
}): SandboxCircle {
  return {
    id: input.id,
    name: input.id,
    tradition: "Ajo",
    mode: "protected",
    journey: "new",
    visibility: "private",
    goal: "General savings",
    goalDescription: "",
    targetMembers: 3,
    targetAmount: 300,
    contribution: 100,
    currency: "GBP",
    cadence: "weekly",
    status: input.status,
    currentRound: input.completedRounds.length + 1,
    completedRounds: input.completedRounds,
    completedAt: input.status === "completed" ? "2026-01-01T00:00:00.000Z" : undefined,
    protectionPolicy: {
      type: "member_backed", label: "Member Protected", payoutGuaranteed: false, depositRounds: 3,
      earlySlotRule: "earned", gracePeriodDays: 3, retryScheduleDays: [1, 3], requiredCoverage: 0,
      coverageLimit: 600, coverageRemaining: 600, coverageStatus: "member_funded",
    },
    protectionClaims: [],
    nextDueDate: "2026-01-01T00:00:00.000Z",
    organizerAccountId: input.organizer ? "account-1" : "another-organizer",
    inviteCode: input.id,
    createdAt: "2025-01-01T00:00:00.000Z",
    members: [{
      id: `${input.id}-member`, accountId: "account-1", name: "Member", initials: "M", role: input.organizer ? "organizer" : "member",
      payoutPosition: 1, paymentRail: "Wallet", contributionStatus: "verified",
      missedPayments: input.missedPayments ?? 0, arrearsStatus: input.arrearsStatus ?? "clear",
    }],
  };
}

test("withholds a promptness rating when evidence is too thin", () => {
  const profile = buildReputationProfile("account-1", [circle({ id: "thin", status: "active", completedRounds: [1] })], []);
  assert.equal(profile.rating, null);
  assert.equal(profile.ratingLabel, "Building history");
  assert.equal(profile.eligibility.depositReductionReview, false);
});

test("uses verified completed history for eligibility and keeps recovery visible", () => {
  const circles = [
    circle({ id: "one", status: "completed", completedRounds: [1, 2, 3], organizer: true }),
    circle({ id: "two", status: "completed", completedRounds: [1, 2, 3], organizer: true }),
    circle({ id: "three", status: "completed", completedRounds: [1, 2, 3], organizer: true }),
  ];
  const settlement = {
    accountId: "account-1",
    onchain: { status: "confirmed" },
  } as SettlementRecord;
  const profile = buildReputationProfile("account-1", circles, [settlement]);
  assert.equal(profile.completedCycles, 3);
  assert.equal(profile.onTimeContributionPercentage, 100);
  assert.equal(profile.rating, 5);
  assert.equal(profile.provenance, "onchain_verified");
  assert.equal(profile.eligibility.depositReductionReview, true);

  circles[2].members[0].arrearsStatus = "recovery_due";
  const withRecovery = buildReputationProfile("account-1", circles, [settlement]);
  assert.equal(withRecovery.openRecoveries, 1);
  assert.equal(withRecovery.eligibility.depositReductionReview, false);
  assert.equal(withRecovery.rating, 4);
});
