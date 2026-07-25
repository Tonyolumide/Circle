import { formatMoney } from "@/lib/currency";
import type { ReputationProfile } from "@/lib/reputation";

export function ReputationCard({ profile }: { profile: ReputationProfile }) {
  const currency = profile.currencies.length === 1 ? profile.currencies[0] : undefined;
  return (
    <section className="reputation-card">
      <div className="reputation-heading">
        <div><p className="eyebrow">Verified savings reputation</p><h2>{profile.ratingLabel}</h2></div>
        <div className="prompt-rating" aria-label={profile.ratingLabel}>
          {[1, 2, 3, 4, 5].map((star) => <span className={profile.rating && star <= profile.rating ? "earned" : ""} key={star}>★</span>)}
        </div>
      </div>
      <p className="reputation-provenance">{profile.evidenceLabel} · Evidence describes savings behaviour, not creditworthiness.</p>
      <div className="reputation-metrics">
        <div><span>Completed cycles</span><b>{profile.completedCycles}</b></div>
        <div><span>On-time contributions</span><b>{profile.onTimeContributionPercentage === null ? "Not enough history" : `${profile.onTimeContributionPercentage}%`}</b></div>
        <div><span>Verified contributions</span><b>{profile.verifiedContributionCount}</b></div>
        <div><span>Verified savings contributed</span><b>{currency ? formatMoney(profile.totalVerifiedSavingsContributed, currency as Parameters<typeof formatMoney>[1]) : profile.totalVerifiedSavingsContributed.toLocaleString()}</b></div>
        <div><span>Largest completed commitment</span><b>{currency ? formatMoney(profile.largestCompletedCommitment, currency as Parameters<typeof formatMoney>[1]) : profile.largestCompletedCommitment.toLocaleString()}</b></div>
        <div><span>Organiser completions</span><b>{profile.organiserCompletions} of {profile.organiserCycles}</b></div>
      </div>
      <div className={`recovery-status ${profile.openRecoveries ? "attention" : ""}`}>
        <b>{profile.openRecoveries ? "Recovery or dispute requires attention" : "No open missed-payment recovery"}</b>
        <span>{profile.missedPayments} recorded missed payment{profile.missedPayments === 1 ? "" : "s"} across the available history</span>
      </div>
      <div className="eligibility-list">
        <b>Evidence-based product access</b>
        <span>{profile.eligibility.repeatCircle ? "✓" : "○"} Repeat-circle access</span>
        <span>{profile.eligibility.earlierSlotReview ? "✓" : "○"} Earlier-slot review</span>
        <span>{profile.eligibility.higherLimitReview ? "✓" : "○"} Higher-limit review</span>
        <span>{profile.eligibility.depositReductionReview ? "✓" : "○"} Deposit-reduction review</span>
      </div>
      <small>Eligibility is a review signal, not an automatic promise. Deposit reductions require reserve capital for the difference. You may request the evidence, dispute an error, and ask for correction.</small>
    </section>
  );
}
