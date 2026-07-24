import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { getDemoAccount } from "@/lib/demo-session";
import { getSandboxStore } from "@/lib/sandbox-store";

export const dynamic = "force-dynamic";

const categoryLabels = {
  contribution: "Contribution",
  payout: "Payout",
  account: "Account",
  circle: "Circle",
};

export default async function ActivityPage() {
  const account = await getDemoAccount();
  if (!account) redirect("/");
  const activities = getSandboxStore().activities.filter((item) => item.accountId === account.id);

  return (
    <AppShell>
      <div className="page narrow-page">
        <PageHeader eyebrow="Complete history" title="Activity you can understand." description="Every account, contribution, and circle event is translated into a clear status. Technical references remain available when you need them." />
        <div className="filter-row" aria-label="Activity filters">
          <button className="active" type="button">Everything</button><button type="button">Contributions</button><button type="button">Payouts</button><button type="button">Account</button>
        </div>
        <section className="activity-list">
          {activities.map((activity) => (
            <article key={activity.id}>
              <span className={`activity-icon activity-${activity.category}`} aria-hidden="true">{activity.category === "contribution" ? "↓" : activity.category === "payout" ? "↑" : activity.category === "circle" ? "◎" : "✓"}</span>
              <div><span className="activity-category">{categoryLabels[activity.category]}</span><h2>{activity.title}</h2><p>{activity.detail}</p><time dateTime={activity.occurredAt}>{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(activity.occurredAt))}</time></div>
              {activity.amount ? <strong>{activity.amount}</strong> : null}
            </article>
          ))}
        </section>
        <aside className="empty-explainer"><b>Looking for technical proof?</b><p>When live GIWA transactions are enabled, each settled event will include an explorer link and a copyable transaction reference.</p></aside>
      </div>
    </AppShell>
  );
}
