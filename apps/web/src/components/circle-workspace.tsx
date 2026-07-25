"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CircleModeGuide } from "@/components/circle-mode-guide";
import type { CircleRole, SandboxCircle } from "@/lib/sandbox-store";
import { formatEstimatedPayoutDate } from "@/lib/circle-schedule";
import { formatMoney } from "@/lib/currency";

type WorkspaceView = "contributions" | "calendar" | "rules" | "invite";

const contributionLabels = {
  awaiting: "Awaiting",
  reported: "Reported—not verified",
  confirmed: "Confirmed off-platform",
  verified: "Provider verified",
  late: "Late",
} as const;

export function CircleWorkspace({ initialCircle, role, accountId }: { initialCircle: SandboxCircle; role: CircleRole; accountId: string }) {
  const [circle, setCircle] = useState(initialCircle);
  const [view, setView] = useState<WorkspaceView>("contributions");
  const [message, setMessage] = useState("");
  const [loadingMember, setLoadingMember] = useState("");
  const [reminderLoading, setReminderLoading] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const currentMember = circle.members.find((member) => member.accountId === accountId);
  const [preferredPosition, setPreferredPosition] = useState(
    currentMember?.payoutPreference?.preferredPosition ?? Math.max(circle.currentRound, currentMember?.payoutPosition ?? circle.currentRound),
  );
  const [preferenceReason, setPreferenceReason] = useState(currentMember?.payoutPreference?.reason ?? "");
  const [preferenceLoading, setPreferenceLoading] = useState(false);
  const settledCount = circle.members.filter((member) => ["confirmed", "verified"].includes(member.contributionStatus)).length;
  const pot = circle.targetAmount;
  const circleFull = circle.members.length >= circle.targetMembers;

  async function updateContribution(memberId: string, action: "report" | "confirm") {
    setLoadingMember(memberId);
    setMessage("");
    try {
      const response = await fetch(`/api/circles/${circle.id}/contributions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ memberId, action }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not update the contribution");
      setCircle(body.circle);
      setMessage(action === "report" ? "Payment reported. It still needs independent confirmation." : "Receipt confirmed. The record remains labelled off-platform.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Something went wrong");
    } finally {
      setLoadingMember("");
    }
  }

  async function sendReminders() {
    setReminderLoading(true);
    setMessage("");
    try {
      const response = await fetch(`/api/circles/${circle.id}/reminders`, { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not queue reminders");
      setMessage(`${body.queued} friendly sandbox reminders queued.`);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Something went wrong");
    } finally {
      setReminderLoading(false);
    }
  }

  async function copyInvite() {
    await navigator.clipboard.writeText(`${window.location.origin}/join/${circle.inviteCode}`);
    setInviteCopied(true);
  }

  async function savePayoutPreference(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPreferenceLoading(true);
    setMessage("");
    try {
      const response = await fetch(`/api/circles/${circle.id}/payout-preference`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ preferredPosition, reason: preferenceReason }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not save your payout preference");
      setCircle(body.circle);
      setMessage("Preference saved for the organizer’s reference. Your agreed payout position has not changed.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Something went wrong");
    } finally {
      setPreferenceLoading(false);
    }
  }

  return (
    <>
      {circle.status === "completed" ? <section className="circle-enrollment-status"><span aria-hidden="true">✓</span><div><b>This circle is complete</b><p>All payouts are finished. Unused security deposits were returned automatically, and the last payout position received the {formatMoney(circle.completionReward ?? 0, circle.currency, 2)} completion reward.</p></div></section> : null}
      {circle.status === "paused" ? <section className="circle-enrollment-status"><span aria-hidden="true">!</span><div><b>This circle is paused before payout</b><p>Available member protection is exhausted. No underfunded payout was sent. The recovery case must be resolved before the rotation can continue.</p></div></section> : null}
      {!circleFull ? <section className="circle-enrollment-status"><span aria-hidden="true">◎</span><div><b>{circle.targetMembers - circle.members.length} more {circle.targetMembers - circle.members.length === 1 ? "person" : "people"} needed</b><p>This circle starts when all {circle.targetMembers} places are filled. No contribution is due yet, and entry closes automatically when the group is complete.</p></div></section> : null}
      <section className={`circle-mode-banner ${circle.mode}`}>
        <div><span>{circle.mode === "tracker" ? "Legacy tracker" : "Protected circle"}</span><h2>{circle.mode === "tracker" ? "Payments happen outside The Circle." : "Payments are verified through settlement."}</h2><p>{circle.mode === "tracker" ? "This older record remains available, but new Tracker circles can no longer be created. Reported and confirmed entries do not prove that money moved." : "Only provider settlement can mark a contribution verified. No organizer can manually create that status."}</p></div>
        <aside><small>Your role</small><b>{role === "organizer" ? "Organizer" : "Member"}</b><p>{role === "organizer" ? "Manage records, reminders, and invitations." : "See rules, report or pay, and follow every status."}</p></aside>
      </section>

      <CircleModeGuide mode={circle.mode} policy={circle.protectionPolicy} currency={circle.currency} compact />

      <section className="metric-grid batch4-metrics">
        <article><span>Round progress</span><strong>{settledCount} of {circle.members.length}</strong><small>{circle.mode === "tracker" ? "Confirmed off-platform" : "Provider verified"}</small></article>
        <article><span>Group pot</span><strong>{formatMoney(pot, circle.currency)}</strong><small>{formatMoney(circle.contribution, circle.currency)} per member</small></article>
        <article><span>Your payout estimate</span><strong>{currentMember ? formatEstimatedPayoutDate(circle, currentMember.payoutPosition) : "—"}</strong><small>{currentMember ? `Position ${currentMember.payoutPosition} · ${circle.status === "completed" ? "Paid" : "Estimate, not a guarantee"}` : "No position assigned"}</small></article>
        <article><span>Payout protection</span><strong>{circle.protectionPolicy.label}</strong><small>{circle.protectionPolicy.payoutGuaranteed ? `${formatMoney(circle.protectionPolicy.coverageRemaining, circle.currency)} reserve remaining` : "Member deposits only · not guaranteed"}</small></article>
      </section>

      <nav className="workspace-tabs" aria-label="Circle workspace sections">
        <button className={view === "contributions" ? "active" : ""} type="button" onClick={() => setView("contributions")}>Contributions</button>
        <button className={view === "calendar" ? "active" : ""} type="button" onClick={() => setView("calendar")}>Payout calendar</button>
        <button className={view === "rules" ? "active" : ""} type="button" onClick={() => setView("rules")}>How rotation works</button>
        <button className={view === "invite" ? "active" : ""} type="button" onClick={() => setView("invite")}>Invite members</button>
      </nav>

      {message ? <p className="workspace-message" role="status">{message}</p> : null}

      {view === "contributions" ? (
        <section className="contribution-workspace">
          <div className="section-heading compact-heading"><div><p className="eyebrow">{circle.status === "completed" ? "Completed" : circleFull ? `Round ${circle.currentRound}` : "Enrollment"}</p><h2>{circle.status === "completed" ? "Every round is settled" : circleFull ? "Who has paid?" : "Waiting for the full group"}</h2></div>{circle.status !== "completed" && circleFull && circle.mode === "protected" && currentMember?.contributionStatus !== "verified" ? <Link className="button button-primary" href="/wallet">Pay from wallet</Link> : null}</div>
          <div className="trust-legend"><span className="legend-reported">Reported</span><p>Member says they paid</p><span className="legend-confirmed">Confirmed</span><p>Organizer checked receipt</p><span className="legend-verified">Verified</span><p>Payment provider settled</p></div>
          <div className="contribution-table" role="table" aria-label="Current round contributions">
            <div className="contribution-table-head" role="row"><span role="columnheader">Member</span><span role="columnheader">Payment route</span><span role="columnheader">Trust status</span><span role="columnheader">Action</span></div>
            {circle.members.map((member) => {
              const canReport = circle.mode === "tracker" && member.accountId === accountId && ["awaiting", "late"].includes(member.contributionStatus);
              const canConfirm = circle.mode === "tracker" && role === "organizer" && member.contributionStatus === "reported";
              const observedRounds = circle.completedRounds.length;
              const promptness = observedRounds >= 3
                ? Math.max(1, Math.min(5, Math.round(((observedRounds - (member.missedPayments ?? 0)) / observedRounds) * 5)))
                : null;
              return <div className="contribution-table-row" role="row" key={member.id}><span className="matrix-member" role="cell"><i>{member.initials}</i><span><b>{member.name}{member.accountId === accountId ? " · You" : ""}</b><small>Position {member.payoutPosition}{member.role === "organizer" ? " · Organizer" : ""} · {promptness ? `${"★".repeat(promptness)}${"☆".repeat(5 - promptness)} promptness` : "Building promptness history"}</small></span></span><span role="cell">{member.paymentRail}</span><span role="cell"><em className={`trust-status status-${member.contributionStatus}`}>{contributionLabels[member.contributionStatus]}</em></span><span className="matrix-action" role="cell">{canReport ? <button type="button" disabled={loadingMember === member.id} onClick={() => updateContribution(member.id, "report")}>Report payment</button> : canConfirm ? <button type="button" disabled={loadingMember === member.id} onClick={() => updateContribution(member.id, "confirm")}>Confirm receipt</button> : <small>{member.contributionStatus === "verified" ? "Automatic" : "No action"}</small>}</span></div>;
            })}
          </div>
          {role === "organizer" ? <aside className="reminder-console"><div><p className="eyebrow">Friendly reminders</p><h3>Reduce chasing without shaming anyone.</h3><p>Scheduled for seven days before, two days before, and the due date. Only members still awaiting payment are contacted.</p></div><button className="button button-secondary" type="button" disabled={reminderLoading} onClick={sendReminders}>{reminderLoading ? "Queuing…" : "Send reminder preview"}</button></aside> : null}
        </section>
      ) : null}

      {view === "calendar" ? (
        <section className="payout-calendar">
          <div className="section-heading compact-heading"><div><p className="eyebrow">Full cycle</p><h2>Everyone has an estimated payout date.</h2><p>Dates move if a round is delayed. Position numbers remain the agreed order unless a future reviewed change is approved.</p></div><span className="testnet-badge">Estimates shown clearly</span></div>
          <ol>{[...circle.members].sort((left, right) => left.payoutPosition - right.payoutPosition).map((member) => { const complete = circle.completedRounds.includes(member.payoutPosition); const active = circle.status !== "completed" && member.payoutPosition === circle.currentRound; return <li className={active ? "active" : complete ? "complete" : ""} key={member.id}><span>{complete ? "✓" : member.payoutPosition}</span><div><b>{member.name}{member.accountId === accountId ? " · You" : ""}</b><small>{complete ? "Paid" : `Estimated ${formatEstimatedPayoutDate(circle, member.payoutPosition)}`} · Position {member.payoutPosition}</small></div><strong>{formatMoney(pot, circle.currency)}</strong>{active ? <em>Current round</em> : complete ? <em>Paid</em> : null}</li>; })}</ol>
          {circle.status !== "completed" && currentMember ? <form className="payout-preference-form" onSubmit={savePayoutPreference}><div><p className="eyebrow">Share a preference</p><h3>When would you prefer your payout?</h3><p>This helps the organizer understand your needs. It does not change the agreed rotation or guarantee approval.</p></div><label>Preferred payout<select value={preferredPosition} onChange={(event) => setPreferredPosition(Number(event.target.value))}>{Array.from({ length: circle.targetMembers - circle.currentRound + 1 }, (_, index) => circle.currentRound + index).map((position) => <option value={position} key={position}>Position {position} · about {formatEstimatedPayoutDate(circle, position)}</option>)}</select></label><label>Why would this timing help?<textarea value={preferenceReason} minLength={10} maxLength={300} required placeholder="For example: school fees are due in September." onChange={(event) => setPreferenceReason(event.target.value)} /><small>{preferenceReason.length}/300 · Shared with the organizer</small></label><button className="button button-primary" type="submit" disabled={preferenceLoading}>{preferenceLoading ? "Saving…" : currentMember.payoutPreference ? "Update preference" : "Save preference"}</button>{currentMember.payoutPreference ? <p className="saved-preference">Recorded for position {currentMember.payoutPreference.preferredPosition}: “{currentMember.payoutPreference.reason}”</p> : null}</form> : null}
          {role === "organizer" ? <section className="preference-overview"><div><p className="eyebrow">Organizer reference</p><h3>Member payout preferences</h3><p>These requests explain timing needs. They do not authorize an order change.</p></div>{circle.members.some((member) => member.payoutPreference) ? <ul>{circle.members.filter((member) => member.payoutPreference).map((member) => <li key={member.id}><b>{member.name}</b><span>Prefers position {member.payoutPreference!.preferredPosition} · about {formatEstimatedPayoutDate(circle, member.payoutPreference!.preferredPosition)}</span><p>{member.payoutPreference!.reason}</p></li>)}</ul> : <p className="empty-preferences">No member has shared a preference yet.</p>}</section> : null}
          <aside className="info-callout"><span aria-hidden="true">i</span><p><b>Payout dates are estimates.</b><br />They are calculated from the next due date and the circle’s {circle.cadence} rhythm. A late or paused round moves later estimates.</p></aside>
        </section>
      ) : null}

      {view === "rules" ? (
        <section className="rotation-rules">
          <div className="section-heading compact-heading"><div><p className="eyebrow">The rotation, in plain language</p><h2>One funded round moves the next person forward.</h2><p>The same visible rules apply to every member.</p></div><span className="testnet-badge">No hidden queue</span></div>
          <ol><li><span>1</span><div><b>The order is agreed before saving begins.</b><p>Position 1 receives the first pot, position 2 receives the second, and so on until every member has received once.</p></div></li><li><span>2</span><div><b>The circle starts only when it is ready.</b><p>All places must be filled and every member must fund the required security deposit before contributions begin.</p></div></li><li><span>3</span><div><b>Everyone contributes for the active round.</b><p>The payment provider verifies each contribution. A member saying “I paid” is never treated as proof by itself.</p></div></li><li><span>4</span><div><b>The full pot goes to that round’s position.</b><p>Once all required contributions are verified, the app pays the scheduled member’s wallet and records the round as complete.</p></div></li><li><span>5</span><div><b>The rotation advances automatically.</b><p>The next numbered position becomes active. Estimated dates update from the latest due date and may move if a round is delayed.</p></div></li><li><span>6</span><div><b>Preferences are information, not permission.</b><p>Members may explain when they would prefer payment and why. The request does not change the fixed order or guarantee an earlier payout.</p></div></li></ol>
          <aside className="rotation-exception"><b>What if someone cannot pay?</b><p>An available security deposit can cover one eligible missed contribution. A repeated or uncovered miss pauses automatic progress for review; the app does not secretly skip a person or rewrite the payout order.</p></aside>
        </section>
      ) : null}

      {view === "invite" ? (
        <section className="invite-workspace">
          <div><p className="eyebrow">Invite safely</p><h2>Rules first. Joining second.</h2><p>Members open a preview showing the mode, amount, rhythm, and complete payout order before accepting.</p><div className="invite-link-box"><span>Invite link</span><code>/join/{circle.inviteCode}</code><button type="button" onClick={copyInvite}>{inviteCopied ? "Copied ✓" : "Copy"}</button></div><ul className="invite-safety-list"><li>Invitation code can be revoked in production</li><li>Joining requires an authenticated account</li><li>No bank or wallet details appear in the invitation</li></ul></div>
          <aside className="invite-qr-card"><Image src={`/api/invites/${circle.inviteCode}/qr`} width={220} height={220} unoptimized alt={`QR code invitation for ${circle.name}`} /><b>Scan to review {circle.name}</b><code>{circle.inviteCode}</code></aside>
        </section>
      ) : null}
    </>
  );
}
