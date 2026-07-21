import { AppShell } from "@/components/app-shell";
import { CreateCircleForm } from "@/components/create-circle-form";
import { PageHeader } from "@/components/page-header";

export const dynamic = "force-dynamic";

export default function CreateCirclePage() {
  return (
    <AppShell>
      <div className="page narrow-page">
        <PageHeader eyebrow="Create or import" title="Bring the circle you already trust." description="Start with free tracking or choose protected payments. Every member reviews the same amount, schedule, and payout order before joining." />
        <CreateCircleForm />
      </div>
    </AppShell>
  );
}
