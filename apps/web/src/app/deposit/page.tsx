import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { DepositFlow } from "@/components/deposit-flow";
import { PageHeader } from "@/components/page-header";
import { getSandboxCircle } from "@/lib/sandbox-store";

export const dynamic = "force-dynamic";

export default async function DepositPage({ searchParams }: { searchParams: Promise<{ circle?: string }> }) {
  const { circle: circleId = "family-goals" } = await searchParams;
  const circle = getSandboxCircle(circleId);
  if (!circle || circle.mode !== "protected") notFound();

  return (
    <AppShell>
      <div className="page narrow-page">
        <div className="breadcrumb"><Link href={`/circles/${circle.id}`}>{circle.name}</Link><span>/</span><span>Make contribution</span></div>
        <PageHeader eyebrow="Make contribution" title="Pay without thinking about crypto." description="Choose a familiar payment method. The conversion and settlement happen behind the scenes." />
        <DepositFlow circle={circle} />
      </div>
    </AppShell>
  );
}
