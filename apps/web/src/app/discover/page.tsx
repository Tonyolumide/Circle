import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { CircleDiscovery } from "@/components/circle-discovery";
import { PageHeader } from "@/components/page-header";
import { getDemoAccount } from "@/lib/demo-session";
import { getAccountTrustSummary, getCircleTrustSummary, getDiscoverableCircles } from "@/lib/sandbox-store";
import type { SupportedCurrency } from "@/lib/currency";

export const dynamic = "force-dynamic";

export default async function DiscoverPage() {
  const account = await getDemoAccount();
  if (!account) redirect("/sign-in?next=/discover");
  const preferredCurrency: SupportedCurrency = account.country === "Nigeria" ? "NGN" : account.country === "United States" ? "USD" : account.country === "United Kingdom" ? "GBP" : "EUR";
  const trust = getAccountTrustSummary(account.id);
  const circles = getDiscoverableCircles(account.id).map((circle) => ({
    id: circle.id,
    name: circle.name,
    tradition: circle.tradition,
    goal: circle.goal,
    goalDescription: circle.goalDescription,
    contribution: circle.contribution,
    currency: circle.currency,
    cadence: circle.cadence,
    memberCount: circle.members.length,
    targetMembers: circle.targetMembers,
    targetAmount: circle.targetAmount,
    currentRound: circle.currentRound,
    trust: getCircleTrustSummary(circle),
  }));

  return (
    <AppShell>
      <div className="page discovery-page">
        <div className="circle-directory-heading">
          <PageHeader eyebrow="Find a circle" title="Choose an amount and timeline that fit." description="Compare exactly what you pay, what you receive, how long the cycle runs, and how many places remain." />
          <Link className="button button-primary" href="/create">Start a goal circle</Link>
        </div>
        <CircleDiscovery initialCircles={circles} preferredCurrency={preferredCurrency} userTrust={trust} />
      </div>
    </AppShell>
  );
}
