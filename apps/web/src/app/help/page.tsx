import { AppShell } from "@/components/app-shell";
import { HelpCentre } from "@/components/help-centre";
import { PageHeader } from "@/components/page-header";

export const dynamic = "force-dynamic";

export default function HelpPage() {
  return (
    <AppShell><div className="page narrow-page"><PageHeader eyebrow="Help centre" title="Answers in plain language." description="Understand the product before committing money or inviting your group." />
      <HelpCentre />
    </div></AppShell>
  );
}
