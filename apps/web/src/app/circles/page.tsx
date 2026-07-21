import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { getDemoAccount } from "@/lib/demo-session";
import { getCirclesForAccount, roleForAccount } from "@/lib/sandbox-store";

export const dynamic = "force-dynamic";

export default async function CirclesPage() {
  const account = await getDemoAccount();
  if (!account) redirect("/");
  const circles = getCirclesForAccount(account.id);
  return <AppShell><div className="page"><div className="circle-directory-heading"><PageHeader eyebrow="Your groups" title="Every circle, clearly separated." description="Tracker circles organise off-platform payments. Protected circles verify settlement. The badge stays visible everywhere." /><Link className="button button-primary" href="/create">Create or import circle</Link></div>{circles.length ? <section className="circle-directory">{circles.map((circle) => { const settled = circle.members.filter((member) => ["confirmed", "verified"].includes(member.contributionStatus)).length; const role = roleForAccount(circle, account.id); return <Link className="directory-card" href={`/circles/${circle.id}`} key={circle.id}><div className="directory-top"><span className={`mode-badge ${circle.mode}`}>{circle.mode === "tracker" ? "Tracker" : "Protected"}</span><em>{role === "organizer" ? "Organizer" : "Member"}</em></div><div className="circle-card-main"><div className="circle-icon">{circle.name.split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase()}</div><div><h2>{circle.name}</h2><p>{circle.tradition} · {circle.members.length} members</p></div></div><div className="directory-stats"><span><small>Contribution</small><b>£{circle.contribution} {circle.cadence}</b></span><span><small>Round</small><b>{circle.currentRound} of {circle.members.length}</b></span><span><small>{circle.mode === "tracker" ? "Confirmed" : "Verified"}</small><b>{settled} of {circle.members.length}</b></span></div><div className="directory-footer"><span>Open circle workspace</span><b>→</b></div></Link>; })}</section> : <section className="empty-circles"><span aria-hidden="true">◎</span><h2>No circles yet.</h2><p>Bring an existing group or start a new agreement in five guided steps.</p><Link className="button button-primary" href="/create">Create your first circle</Link></section>}</div></AppShell>;
}
