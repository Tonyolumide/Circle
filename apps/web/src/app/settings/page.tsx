import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { SettingsPanel } from "@/components/settings-panel";
import { getDemoAccount } from "@/lib/demo-session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const account = await getDemoAccount();
  if (!account) redirect("/");
  return <AppShell><div className="page"><PageHeader eyebrow="Your account" title="Settings without the jargon." description="Manage your profile, payment preferences, alerts, and protected account in one place." /><SettingsPanel account={account} /></div></AppShell>;
}
