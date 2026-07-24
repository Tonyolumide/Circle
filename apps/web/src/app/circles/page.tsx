import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { getDemoAccount } from "@/lib/demo-session";
import { getCirclesForAccount, roleForAccount } from "@/lib/sandbox-store";
import { formatMoney } from "@/lib/currency";

export const dynamic = "force-dynamic";

export default async function CirclesPage() {
  const account = await getDemoAccount();
  if (!account) redirect("/");
  const circles = getCirclesForAccount(account.id);
  return <AppShell><div className="page"><div className="circle-directory-heading"><PageHeader eyebrow="Your groups" title="Every circle, clearly organised." description="All new and imported circles use Protected payments. Older Tracker records remain visible and are labelled as legacy." /><div className="button-row"><Link className="button button-secondary" href="/discover">Find a circle</Link><Link className="button button-primary" href="/create">Create or import circle</Link></div></div>{circles.length ? <section className="circle-directory">{circles.map((circle) => { const settled = circle.members.filter((member) => ["confirmed", "verified"].includes(member.contributionStatus)).length; const role = roleForAccount(circle, account.id); return <Link className="directory-card" href={`/circles/${circle.id}`} key={circle.id}><div className="directory-top"><span className={`mode-badge ${circle.mode}`}>{circle.mode === "tracker" ? "Legacy tracker" : "Protected"}</span><em>{role === "organizer" ? "Organizer" : "Member"}</em></div><div className="circle-card-main"><div className="circle-icon">{circle.name.split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase()}</div><div><h2>{circle.name}</h2><p>{circle.goal} · {circle.members.length} members</p></div></div><div className="directory-stats"><span><small>Contribution</small><b>{formatMoney(circle.contribution, circle.currency)} {circle.cadence}</b></span><span><small>Round</small><b>{circle.currentRound} of {circle.members.length}</b></span><span><small>{circle.mode === "tracker" ? "Confirmed" : "Verified"}</small><b>{settled} of {circle.members.length}</b></span></div><div className="directory-footer"><span>Open circle workspace</span><b>→</b></div></Link>; })}</section> : <section className="empty-circles"><span aria-hidden="true">◎</span><h2>Find people saving toward the same thing.</h2><p>Browse open goal-based circles or create one of your own. Personal invitations are optional.</p><div className="button-row"><Link className="button button-primary" href="/discover">Find a matching circle</Link><Link className="button button-secondary" href="/create">Create a circle</Link></div></section>}</div></AppShell>;
}
