import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Brand } from "@/components/brand";
import { InviteCodeForm } from "@/components/invite-code-form";
import { getDemoAccount } from "@/lib/demo-session";
import { getCirclesForAccount, roleForAccount } from "@/lib/sandbox-store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const account = await getDemoAccount();

  if (!account) {
    return (
      <main className="public-home">
        <header className="public-nav"><Brand /><nav aria-label="Visitor navigation"><Link href="/sign-in">Sign in</Link><Link className="button button-primary" href="/onboarding">Create free account</Link></nav></header>
        <section className="public-hero">
          <div className="public-hero-copy">
            <p className="eyebrow">Savings circles, made clear</p>
            <h1>Join the people you trust. See every promise.</h1>
            <p>Save with people you know. The Circle makes every contribution, commitment, and payout clear—so trust is strengthened, not tested.</p>
            <div className="button-row"><Link className="button button-primary" href="/onboarding">Create my account</Link><Link className="button button-secondary" href="/sign-in">I already have an account</Link></div>
            <small>Local product sandbox · No real identity check or money movement</small>
          </div>
          <aside className="new-user-map" aria-label="How joining works">
            <p className="eyebrow">New here?</p><h2>Start in three small steps.</h2>
            <ol><li><span>1</span><div><b>Create your account</b><small>Use familiar details—no crypto knowledge needed.</small></div></li><li><span>2</span><div><b>Join or create a circle</b><small>Review the amount, schedule, members, and payout order.</small></div></li><li><span>3</span><div><b>Choose how you pay</b><small>Bank and mobile-money routes sit alongside optional wallet payments.</small></div></li></ol>
          </aside>
        </section>
        <section className="visitor-options">
          <article><p className="eyebrow">Have an invitation?</p><h2>Preview the rules first.</h2><p>Enter the code from your organizer. You can read the agreement before creating an account or accepting.</p><InviteCodeForm /></article>
          <article className="new-account-card"><p className="eyebrow">No invitation yet?</p><h2>Start your own circle.</h2><p>Create a personal sandbox account, then choose free tracking for an existing group or set up a new protected circle.</p><Link className="button button-secondary" href="/onboarding">Create my account</Link></article>
        </section>
        <section className="public-trust"><div><b>Fiat first</b><span>Pay from a bank, card, or supported mobile-money account.</span></div><div><b>Clear status</b><span>Reported, confirmed, and provider-verified never look the same.</span></div><div><b>Crypto optional</b><span>Settlement technology stays behind the interface unless you want it.</span></div></section>
      </main>
    );
  }

  const circles = getCirclesForAccount(account.id);
  const primary = circles.find((circle) => circle.mode === "protected") ?? circles[0];
  const contributed = primary ? primary.contribution * Math.max(primary.currentRound - 1, 0) : 0;

  return (
    <AppShell><div className="page dashboard-page">
      <section className="welcome-row"><div><p className="eyebrow">Tuesday, 21 July</p><h1>Good morning, {account.name.split(" ")[0]}.</h1><p>{primary ? `You have ${circles.length} circle${circles.length === 1 ? "" : "s"}. Every payment status now shows how it was confirmed.` : "Bring an existing savings group or start a new agreement with guidance."}</p></div><Link className="button button-primary desktop-action" href="/create">Create or import circle</Link></section>
      {primary ? <section className="hero-grid" aria-label="Savings overview"><article className="balance-card"><div className="card-label-row"><span className="card-kicker">Your circle record</span><span className="secure-label">{primary.mode === "protected" ? "Protected by settlement rules" : "Tracker record only"}</span></div><strong className="hero-amount">£{contributed}</strong><p>Contributed across {Math.max(primary.currentRound - 1, 0)} completed rounds</p><div className="balance-footer"><span><b>£{primary.contribution * primary.members.length}</b> group pot</span><span><b>{primary.members.find((member) => member.accountId === account.id)?.payoutPosition ?? "—"}</b> your payout turn</span></div></article><article className={`due-card ${primary.mode === "tracker" ? "tracker-due-card" : ""}`}><div><span className="card-kicker">Current round</span><span className={`mode-badge ${primary.mode}`}>{primary.mode === "tracker" ? "Tracker" : "Protected"}</span></div><strong>£{primary.contribution}</strong><p>{primary.name} · Round {primary.currentRound} of {primary.members.length}</p><Link className="button button-light" href={primary.mode === "protected" ? `/deposit?circle=${primary.id}` : `/circles/${primary.id}`}>{primary.mode === "protected" ? "Pay from bank account" : "Open payment record"}</Link><small>{primary.mode === "protected" ? "Provider settlement creates verified status" : "Reported entries are not bank verification"}</small></article></section> : <section className="empty-dashboard"><span aria-hidden="true">◎</span><h2>Your first circle starts with one choice.</h2><p>Use free tracking for payments your group already makes, or choose protected settlement.</p><Link className="button button-primary" href="/create">Choose how to start</Link></section>}
      <section className="adoption-banner"><div><p className="eyebrow">Batch 4</p><h2>Keep your circle. Choose your protection.</h2><p>Tracker mode gets the group organised for free. Protected mode adds verified settlement and rule-based safeguards.</p></div><div className="adoption-choices"><span><b>Tracker</b>Reported → confirmed</span><i>or</i><span><b>Protected</b>Provider → verified</span></div><Link className="button button-secondary" href="/create">Compare both modes</Link></section>
      <section className="section-block"><div className="section-heading"><div><p className="eyebrow">Your circles</p><h2>Saving together</h2></div><Link className="text-link" href="/circles">View all <span>→</span></Link></div><div className="dashboard-circle-grid">{circles.map((circle) => { const progress = Math.round((circle.currentRound / circle.members.length) * 100); const role = roleForAccount(circle, account.id); return <Link className="circle-card" href={`/circles/${circle.id}`} key={circle.id}><div className="directory-top"><span className={`mode-badge ${circle.mode}`}>{circle.mode === "tracker" ? "Tracker" : "Protected"}</span><em>{role === "organizer" ? "Organizer" : "Member"}</em></div><div className="circle-card-main"><div className="circle-icon">{circle.name.split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase()}</div><div><h3>{circle.name}</h3><p>{circle.members.length} members · £{circle.contribution} {circle.cadence}</p></div></div><div className="circle-progress-copy"><span>Round {circle.currentRound} of {circle.members.length}</span><b>{progress}%</b></div><div className="progress-track" aria-label={`${progress}% complete`}><span style={{ width: `${progress}%` }} /></div><div className="circle-card-footer"><span>Next payout</span><strong>{circle.members.find((member) => member.payoutPosition === circle.currentRound)?.name ?? "To be confirmed"} · £{circle.contribution * circle.members.length}</strong></div></Link>; })}</div></section>
      <section className="promise-strip"><div><span aria-hidden="true">✓</span><p><b>Truthful status labels</b><br />Reported, confirmed, and verified never mean the same thing.</p></div><div><span aria-hidden="true">£</span><p><b>Start without changing payments</b><br />Cash, bank, and mobile money can stay off-platform.</p></div><div><span aria-hidden="true">◎</span><p><b>Upgrade when the group is ready</b><br />Protected settlement remains an explicit choice.</p></div></section>
    </div></AppShell>
  );
}
