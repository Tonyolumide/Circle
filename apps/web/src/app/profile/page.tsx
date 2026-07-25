import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { ReputationCard } from "@/components/reputation-card";
import { getDemoAccount } from "@/lib/demo-session";
import { getReputationProfile } from "@/lib/sandbox-store";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const account = await getDemoAccount();
  if (!account) redirect("/");
  const profile = getReputationProfile(account.id);
  return (
    <AppShell>
      <div className="page">
        <PageHeader eyebrow="Portable evidence" title={`${account.name}'s savings history`} description="A careful record of completed savings behaviour, with verification source and unresolved issues kept visible." />
        <ReputationCard profile={profile} />
      </div>
    </AppShell>
  );
}
