import type { SandboxCircle, SettlementRecord } from "@/lib/sandbox-store";

export type ReputationProvenance = "tracker_reported" | "provider_verified" | "onchain_verified";

export type ReputationProfile = {
  completedCycles: number;
  onTimeContributionPercentage: number | null;
  verifiedContributionCount: number;
  totalVerifiedSavingsContributed: number;
  currencies: string[];
  largestCompletedCommitment: number;
  organiserCycles: number;
  organiserCompletions: number;
  missedPayments: number;
  openRecoveries: number;
  provenance: ReputationProvenance;
  rating: number | null;
  ratingLabel: string;
  evidenceLabel: string;
  eligibility: {
    repeatCircle: boolean;
    earlierSlotReview: boolean;
    higherLimitReview: boolean;
    depositReductionReview: boolean;
  };
};

export function buildReputationProfile(
  accountId: string,
  circles: SandboxCircle[],
  settlements: SettlementRecord[],
): ReputationProfile {
  const memberships = circles
    .map((circle) => ({ circle, member: circle.members.find((member) => member.accountId === accountId) }))
    .filter((entry) => entry.member);
  const completed = memberships.filter(({ circle }) => circle.status === "completed");
  const missedPayments = memberships.reduce((total, { member }) => total + (member?.missedPayments ?? 0), 0);
  const expectedContributions = memberships.reduce(
    (total, { circle }) => total + circle.completedRounds.length,
    0,
  );
  const verifiedContributionCount = Math.max(0, expectedContributions - missedPayments);
  const onTimeContributionPercentage = expectedContributions
    ? Math.round((verifiedContributionCount / expectedContributions) * 1000) / 10
    : null;
  const relevantSettlements = settlements.filter((settlement) => settlement.accountId === accountId);
  const hasOnchain = relevantSettlements.some((settlement) => settlement.onchain?.status === "confirmed");
  const hasProvider = relevantSettlements.length > 0 || memberships.some(({ circle }) => circle.mode === "protected");
  const provenance: ReputationProvenance = hasOnchain
    ? "onchain_verified"
    : hasProvider
      ? "provider_verified"
      : "tracker_reported";
  const organiserCycles = memberships.filter(({ circle }) => circle.organizerAccountId === accountId).length;
  const organiserCompletions = completed.filter(({ circle }) => circle.organizerAccountId === accountId).length;
  const openRecoveries = memberships.filter(({ member }) => member?.arrearsStatus === "recovery_due").length;
  const totalVerifiedSavingsContributed = memberships.reduce(
    (total, { circle }) => total + (circle.completedRounds.length * circle.contribution),
    0,
  );
  const largestCompletedCommitment = completed.reduce(
    (largest, { circle }) => Math.max(largest, circle.contribution * circle.targetMembers),
    0,
  );

  const enoughEvidence = expectedContributions >= 3;
  const rating = enoughEvidence && onTimeContributionPercentage !== null
    ? Math.max(1, Math.min(5, Math.round(onTimeContributionPercentage / 20) - (openRecoveries ? 1 : 0)))
    : null;
  const cleanVerifiedHistory = provenance !== "tracker_reported" && openRecoveries === 0;

  return {
    completedCycles: completed.length,
    onTimeContributionPercentage,
    verifiedContributionCount,
    totalVerifiedSavingsContributed,
    currencies: [...new Set(memberships.map(({ circle }) => circle.currency))],
    largestCompletedCommitment,
    organiserCycles,
    organiserCompletions,
    missedPayments,
    openRecoveries,
    provenance,
    rating,
    ratingLabel: rating ? `${rating} of 5 for promptness` : "Building history",
    evidenceLabel: provenance === "onchain_verified"
      ? "On-chain verified"
      : provenance === "provider_verified"
        ? "Provider verified"
        : "Tracker reported",
    eligibility: {
      repeatCircle: completed.length >= 1 && openRecoveries === 0,
      earlierSlotReview: cleanVerifiedHistory && completed.length >= 2 && (onTimeContributionPercentage ?? 0) >= 95,
      higherLimitReview: cleanVerifiedHistory && completed.length >= 2 && (onTimeContributionPercentage ?? 0) >= 95,
      depositReductionReview: cleanVerifiedHistory && completed.length >= 3 && (onTimeContributionPercentage ?? 0) >= 98,
    },
  };
}
