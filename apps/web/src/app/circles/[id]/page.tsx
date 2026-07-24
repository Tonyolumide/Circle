import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { CircleWorkspace } from "@/components/circle-workspace";
import { PageHeader } from "@/components/page-header";
import { formatMoney } from "@/lib/currency";
import { getDemoAccount } from "@/lib/demo-session";
import { getSandboxCircle, roleForAccount } from "@/lib/sandbox-store";

export const dynamic = "force-dynamic";

export default async function CirclePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const circle = getSandboxCircle(id);
  if (!circle) notFound();
  const account = await getDemoAccount();
  if (!account) redirect("/");
  const role = roleForAccount(circle, account.id);
  if (!role) notFound();

  return (
    <AppShell>
      <div className="page">
        <div className="breadcrumb"><Link href="/circles">My circles</Link><span>/</span><span>{circle.name}</span></div>
        <div className="circle-title-row"><PageHeader eyebrow={`${circle.tradition} · ${circle.mode === "tracker" ? "Legacy tracker" : "Protected"}`} title={circle.name} description={`${circle.members.length} members · ${formatMoney(circle.contribution, circle.currency)} ${circle.cadence} · Round ${circle.currentRound} of ${circle.members.length}`} /></div>
        <CircleWorkspace initialCircle={circle} role={role} accountId={account.id} />
      </div>
    </AppShell>
  );
}
