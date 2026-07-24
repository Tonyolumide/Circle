import type { SandboxCircle } from "@/lib/sandbox-store";

export function estimatedPayoutDate(circle: SandboxCircle, payoutPosition: number) {
  const estimate = new Date(circle.nextDueDate);
  const steps = payoutPosition - circle.currentRound;

  if (circle.cadence === "monthly") {
    estimate.setUTCMonth(estimate.getUTCMonth() + steps);
  } else {
    estimate.setUTCDate(estimate.getUTCDate() + steps * (circle.cadence === "fortnightly" ? 14 : 7));
  }

  return estimate;
}

export function formatEstimatedPayoutDate(circle: SandboxCircle, payoutPosition: number) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(estimatedPayoutDate(circle, payoutPosition));
}
