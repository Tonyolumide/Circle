import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { isAdminSignedIn } from "@/lib/admin-session";
import { getAdminOverview } from "@/lib/sandbox-store";
import { formatEstimatedPayoutDate } from "@/lib/circle-schedule";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!(await isAdminSignedIn())) redirect("/admin/sign-in");
  const overview = getAdminOverview();
  return (
    <div className="admin-page">
      <header className="topbar"><Brand /><b>Platform administration</b><form action="/api/admin/sign-out" method="post"><button className="button button-secondary" type="submit">Sign out</button></form></header>
      <main className="page">
        <div className="admin-heading"><p className="eyebrow">Operations overview</p><h1>Protect the system, not control the pot.</h1><p>Monitor identity, settlement, security deposits, complaints, and provider health. Circle amounts, payout order, and verified status remain rule-controlled.</p></div>
        <section className="metric-grid admin-metrics"><article><span>Accounts</span><strong>{overview.accounts}</strong><small>Sandbox users</small></article><article><span>Protected circles</span><strong>{overview.protectedCircles}</strong><small>{overview.openCircles} open for matching</small></article><article><span>Security deposits due</span><strong>{overview.depositsDue}</strong><small>Need member action</small></article><article><span>Verified settlements</span><strong>{overview.settlements}</strong><small>Provider records</small></article></section>
        <section className="metric-grid admin-metrics"><article><span>Ledger transactions</span><strong>{overview.ledgerTransactions}</strong><small>{overview.ledgerPostings} immutable postings</small></article><article><span>Active holds</span><strong>{overview.activeHolds}</strong><small>Reduce available balance</small></article><article><span>Reconciliation breaks</span><strong>{overview.reconciliationBreaks}</strong><small>{overview.reconciliationBreaks ? "Need investigation" : "No open mismatch"}</small></article></section>
        <section className="metric-grid admin-metrics"><article><span>Completed circles</span><strong>{overview.completedCircles}</strong><small>Eligible for repeat-cycle measurement</small></article><article><span>Repeat organiser rate</span><strong>{overview.repeatOrganizerRate}%</strong><small>Started another circle after completion</small></article><article><span>Organiser referrals</span><strong>{overview.organizerReferrals}</strong><small>Members who later organised</small></article><article><span>Open recoveries</span><strong>{overview.openRecoveries}</strong><small>Must remain visible in reputation</small></article></section>
        <section className="admin-preferences">
          <div><p className="eyebrow">Operating queues</p><h2>Support, reconciliation, and incidents</h2><p>Production tables preserve ownership, severity, service deadlines, evidence, and every state transition.</p></div>
          <div className="admin-preference-list">
            <article><div><b>Identity and recovery</b><span>Dual-channel verification</span></div><strong>No agent can directly replace an identity</strong><p>Recovery requests require verified factors, a cooling-off period, risk review, and an immutable decision record.</p></article>
            <article><div><b>Recurring payments</b><span>Mandate-scoped</span></div><strong>Explicit amount and cancellation controls</strong><p>Retries never change the agreed contribution and stop when a mandate is revoked or a circle is paused.</p></article>
            <article><div><b>Reconciliation</b><span>Provider → bank → ledger</span></div><strong>{overview.reconciliationBreaks} open break{overview.reconciliationBreaks === 1 ? "" : "s"}</strong><p>Unmatched money is investigated; it is never forced into balance by editing postings.</p></article>
            <article><div><b>Incident management</b><span>Named commander</span></div><strong>Severity, containment, and customer impact</strong><p>Material incidents freeze affected operations, retain evidence, and trigger partner and regulator notification rules.</p></article>
          </div>
        </section>
        <section className="admin-responsibility-grid">
          <article><span>1</span><div><b>Member safety</b><p>Review identity and risk alerts, handle account recovery, and escalate suspicious behaviour.</p></div></article>
          <article><span>2</span><div><b>Payment operations</b><p>Trace provider settlements, reconcile wallet balances, and investigate failed or delayed transactions.</p></div></article>
          <article><span>3</span><div><b>Disputes and support</b><p>Collect evidence, apply published policies consistently, and keep an auditable case history.</p></div></article>
          <article><span>4</span><div><b>Platform controls</b><p>Pause risky access, manage providers and fees, and monitor the completion-reward budget.</p></div></article>
        </section>
        <section className="admin-preferences">
          <div><p className="eyebrow">Reference only</p><h2>Payout timing preferences</h2><p>Support can understand members’ stated needs, but cannot alter the accepted payout order.</p></div>
          {overview.payoutPreferences.length ? <div className="admin-preference-list">{overview.payoutPreferences.map(({ circle, member, preference }) => <article key={`${circle.id}:${member.id}`}><div><b>{member.name}</b><span>{circle.name}</span></div><strong>Position {preference.preferredPosition} · about {formatEstimatedPayoutDate(circle, preference.preferredPosition)}</strong><p>{preference.reason}</p></article>)}</div> : <p className="empty-preferences">No payout timing preferences have been submitted.</p>}
        </section>
        <aside className="admin-boundary"><b>Admin cannot</b><p>Redirect a pot, change payout order after acceptance, mark an unsettled payment verified, take a member’s deposit as revenue, or silently change fees and rewards.</p></aside>
      </main>
    </div>
  );
}
