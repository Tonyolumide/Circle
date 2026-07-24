import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { DepositFlow } from "@/components/deposit-flow";
import { PageHeader } from "@/components/page-header";
import { getSandboxCircle } from "@/lib/sandbox-store";
import { paymentMethods, type PaymentMethod } from "@/lib/payments/types";

export const dynamic = "force-dynamic";

export default async function DepositPage({ searchParams }: { searchParams: Promise<{ circle?: string; method?: string }> }) {
  const { circle: circleId = "family-goals", method } = await searchParams;
  const circle = getSandboxCircle(circleId);
  if (!circle || circle.mode !== "protected") notFound();
  const initialMethod = paymentMethods.includes(method as PaymentMethod) ? method as PaymentMethod : "bank_transfer";

  return (
    <AppShell>
      <div className="page narrow-page">
        <div className="breadcrumb"><Link href={`/circles/${circle.id}`}>{circle.name}</Link><span>/</span><span>Make contribution</span></div>
        <PageHeader eyebrow="Make contribution" title="Contribute your way." description="Use a familiar fiat payment method or connect your wallet and sign the SavingsCircle transactions yourself." />
        <DepositFlow circle={circle} initialMethod={initialMethod} />
      </div>
    </AppShell>
  );
}
