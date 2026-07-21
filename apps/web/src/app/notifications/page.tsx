import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { getDemoAccount } from "@/lib/demo-session";
import { getSandboxStore } from "@/lib/sandbox-store";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const account = await getDemoAccount();
  if (!account) redirect("/");
  const notifications = getSandboxStore().notifications.filter((item) => item.accountId === account.id);

  return (
    <AppShell>
      <div className="page narrow-page">
        <PageHeader eyebrow="Stay on track" title="Notifications" description="Deadlines, confirmations, and payout updates—without unnecessary technical noise." />
        <section className="notification-list">
          {notifications.map((notification) => (
            <article className={!notification.read ? "unread" : ""} key={notification.id}>
              <span className={`notification-icon notification-${notification.kind}`} aria-hidden="true">{notification.kind === "success" ? "✓" : notification.kind === "reminder" ? "◷" : "i"}</span>
              <div><h2>{notification.title}</h2><p>{notification.detail}</p><time dateTime={notification.createdAt}>{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(notification.createdAt))}</time></div>
              {!notification.read ? <span className="unread-dot" aria-label="Unread" /> : null}
            </article>
          ))}
        </section>
        <p className="notification-preference-link">Choose which alerts you receive in <a href="/settings">notification settings</a>.</p>
      </div>
    </AppShell>
  );
}
