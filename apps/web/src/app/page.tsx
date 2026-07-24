import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Brand } from "@/components/brand";
import { InviteCodeForm } from "@/components/invite-code-form";
import { LiveGreeting } from "@/components/live-greeting";
import { getDemoAccount } from "@/lib/demo-session";
import { getCirclesForAccount, roleForAccount } from "@/lib/sandbox-store";
import { formatMoney } from "@/lib/currency";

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
            <h1>Save toward what matters. Find a circle that fits.</h1>
            <p>Join people who share your savings goal—or start a private circle of your own. Every contribution, commitment, and payout stays clear.</p>
            <div className="button-row"><Link className="button button-primary" href="/onboarding?next=/discover">Find a circle</Link><Link className="button button-secondary" href="/onboarding">Start my own circle</Link></div>
            <small>Local product sandbox · No real identity check or money movement</small>
          </div>
          <aside className="new-user-map" aria-label="How joining works">
            <p className="eyebrow">New here?</p><h2>Start in three small steps.</h2>
            <ol><li><span>1</span><div><b>Create your account</b><small>Use familiar details—no crypto knowledge needed.</small></div></li><li><span>2</span><div><b>Find, join, or create</b><small>Match by goal or keep your circle invitation-only.</small></div></li><li><span>3</span><div><b>Choose how you pay</b><small>Bank and mobile-money routes sit alongside optional wallet payments.</small></div></li></ol>
          </aside>
        </section>
        <section className="visitor-options">
          <article><p className="eyebrow">Have an invitation?</p><h2>Preview the rules first.</h2><p>Enter the code from your organizer. You can read the agreement before creating an account or accepting.</p><InviteCodeForm /></article>
          <article className="new-account-card"><p className="eyebrow">No invitation needed</p><h2>Find your savings match.</h2><p>Create an account to explore circles by goal, contribution, schedule, and available places—or start your own.</p><Link className="button button-secondary" href="/onboarding?next=/discover">Explore circles</Link></article>
        </section>
        <section className="public-trust"><div><b>Fiat first</b><span>Pay from a bank, card, or supported mobile-money account.</span></div><div><b>Clear status</b><span>Reported, confirmed, and provider-verified never look the same.</span></div><div><b>USDC optional</b><span>Stablecoin funding is available; volatile crypto is not accepted.</span></div></section>
      </main>
    );
  }

  const circles = getCirclesForAccount(account.id);
  const primary = circles.find((circle) => circle.mode === "protected") ?? circles[0];
  const contributed = primary ? primary.contribution * Math.max(primary.currentRound - 1, 0) : 0;

  return (
    <AppShell><div className="page dashboard-page">
      <section className="welcome-row"><div><p className="eyebrow">Your savings home</p><LiveGreeting firstName={account.name.split(" ")[0]} /><p>{primary ? `You have ${circles.length} circle${circles.length === 1 ? "" : "s"}. See what is due, add money, or find another goal.` : "Find people saving toward the same goal, or start a circle of your own."}</p></div><Link className="button button-primary desktop-action" href="/discover">Find a circle</Link></section>
      {primary ? <section className="hero-grid" aria-label="Savings overview"><article className="balance-card"><div className="card-label-row"><span className="card-kicker">Your circle record</span><span className="secure-label">{primary.mode === "protected" ? "Payments checked by provider" : "Payments recorded by members"}</span></div><strong className="hero-amount">{formatMoney(contributed, primary.currency)}</strong><p>Contributed across {Math.max(primary.currentRound - 1, 0)} completed rounds</p><div className="balance-footer"><span><b>{formatMoney(primary.targetAmount, primary.currency)}</b> received on your turn</span><span><b>{primary.members.find((member) => member.accountId === account.id)?.payoutPosition ?? "—"}</b> your payout turn</span></div></article><article className={`due-card ${primary.mode === "tracker" ? "tracker-due-card" : ""}`}><div><span className="card-kicker">Your next contribution</span><span className={`mode-badge ${primary.mode}`}>{primary.mode === "tracker" ? "Recorded by group" : "Provider checked"}</span></div><strong>{formatMoney(primary.contribution, primary.currency)}</strong><p>{primary.name} · Round {primary.currentRound} of {primary.targetMembers}</p><Link className="button button-light" href={primary.mode === "protected" ? "/wallet" : `/circles/${primary.id}`}>{primary.mode === "protected" ? "Add money or pay circle" : "Open payment record"}</Link><small>{primary.mode === "protected" ? "Use your in-app wallet to contribute" : "Check your own payment receipt"}</small></article></section> : <section className="empty-dashboard"><span aria-hidden="true">◎</span><h2>Choose how you want to begin.</h2><p>Find a circle that matches your goal, or create one with your own rules.</p><div className="button-row"><Link className="button button-primary" href="/discover">Find a circle</Link><Link className="button button-secondary" href="/create">Start a circle</Link></div></section>}
      <section className="adoption-banner"><div><p className="eyebrow">One Protected standard</p><h2>Start fresh or bring your existing circle.</h2><p>Either path uses the in-app wallet, provider-verified payments, security deposits, and visible payout rules.</p></div><div className="adoption-choices"><span><b>Start new</b>Set every rule together</span><i>or</i><span><b>Bring a circle</b>Keep members and current round</span></div><Link className="button button-secondary" href="/create">Choose how to begin</Link></section>
      <section className="section-block"><div className="section-heading"><div><p className="eyebrow">Your circles</p><h2>Saving together</h2></div><Link className="text-link" href="/circles">View all <span>→</span></Link></div><div className="dashboard-circle-grid">{circles.map((circle) => { const progress = Math.round((circle.currentRound / circle.targetMembers) * 100); const role = roleForAccount(circle, account.id); return <Link className="circle-card" href={`/circles/${circle.id}`} key={circle.id}><div className="directory-top"><span className={`mode-badge ${circle.mode}`}>{circle.mode === "tracker" ? "Legacy tracker" : "Protected"}</span><em>{role === "organizer" ? "Organizer" : "Member"}</em></div><div className="circle-card-main"><div className="circle-icon">{circle.name.split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase()}</div><div><h3>{circle.name}</h3><p>{circle.members.length} of {circle.targetMembers} members · {formatMoney(circle.contribution, circle.currency)} {circle.cadence}</p></div></div><div className="circle-progress-copy"><span>Round {circle.currentRound} of {circle.targetMembers}</span><b>{progress}%</b></div><div className="progress-track" aria-label={`${progress}% complete`}><span style={{ width: `${progress}%` }} /></div><div className="circle-card-footer"><span>Receive on each turn</span><strong>{formatMoney(circle.targetAmount, circle.currency)}</strong></div></Link>; })}</div></section>
      <section className="promise-strip"><div><span aria-hidden="true">✓</span><p><b>Provider-verified payments</b><br />Every new circle follows the same Protected standard.</p></div><div><span aria-hidden="true">¤</span><p><b>Existing groups keep their progress</b><br />Import members, rules, payout order, and current round.</p></div><div><span aria-hidden="true">◎</span><p><b>Protection before activation</b><br />Every member accepts the rules and funds their security deposit.</p></div></section>
    </div></AppShell>
  );
}
