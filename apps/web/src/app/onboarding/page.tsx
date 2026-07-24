import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { OnboardingFlow } from "@/components/onboarding-flow";
import { getDemoAccount, safeNextPath } from "@/lib/demo-session";

export const dynamic = "force-dynamic";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const nextPath = safeNextPath((await searchParams).next);
  if (await getDemoAccount()) redirect(nextPath);

  return (
    <main className="onboarding-page">
      <header className="onboarding-topbar"><Brand /><span>Need help? <a href="mailto:support@example.com">Contact support</a></span></header>
      <OnboardingFlow nextPath={nextPath} />
    </main>
  );
}
