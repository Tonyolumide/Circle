"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { CircleRole, SandboxCircle } from "@/lib/sandbox-store";

type WorkspaceView = "contributions" | "calendar" | "invite";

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
  const settledCount = circle.members.filter((member) => ["confirmed", "verified"].includes(member.contributionStatus)).length;
  const pot = circle.contribution * circle.members.length;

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

  return (
    <>
      <section className={`circle-mode-banner ${circle.mode}`}>
        <div><span>{circle.mode === "tracker" ? "Free tracker" : "Protected circle"}</span><h2>{circle.mode === "tracker" ? "Payments happen outside The Circle." : "Payments are verified through settlement."}</h2><p>{circle.mode === "tracker" ? "Reported and confirmed entries organise the group but do not prove that money moved. Members should check their bank, mobile-money, or cash record." : "Only provider settlement can mark a contribution verified. No organizer can manually create that status."}</p></div>
        <aside><small>Your role</small><b>{role === "organizer" ? "Organizer" : "Member"}</b><p>{role === "organizer" ? "Manage records, reminders, and invitations." : "See rules, report or pay, and follow every status."}</p></aside>
      </section>

      <section className="metric-grid batch4-metrics">
        <article><span>Round progress</span><strong>{settledCount} of {circle.members.length}</strong><small>{circle.mode === "tracker" ? "Confirmed off-platform" : "Provider verified"}</small></article>
        <article><span>Group pot</span><strong>£{pot}</strong><small>£{circle.contribution} per member</small></article>
        <article><span>Your payout turn</span><strong>{currentMember?.payoutPosition ?? "—"}</strong><small>Round {circle.currentRound} is active</small></article>
      </section>

      <nav className="workspace-tabs" aria-label="Circle workspace sections">
        <button className={view === "contributions" ? "active" : ""} type="button" onClick={() => setView("contributions")}>Contributions</button>
        <button className={view === "calendar" ? "active" : ""} type="button" onClick={() => setView("calendar")}>Payout calendar</button>
        <button className={view === "invite" ? "active" : ""} type="button" onClick={() => setView("invite")}>Invite members</button>
      </nav>

      {message ? <p className="workspace-message" role="status">{message}</p> : null}

      {view === "contributions" ? (
        <section className="contribution-workspace">
          <div className="section-heading compact-heading"><div><p className="eyebrow">Round {circle.currentRound}</p><h2>Who has paid?</h2></div>{circle.mode === "protected" && currentMember?.contributionStatus !== "verified" ? <Link className="button button-primary" href={`/deposit?circle=${circle.id}`}>Make verified contribution</Link> : null}</div>
          <div className="trust-legend"><span className="legend-reported">Reported</span><p>Member says they paid</p><span className="legend-confirmed">Confirmed</span><p>Organizer checked receipt</p><span className="legend-verified">Verified</span><p>Payment provider settled</p></div>
          <div className="contribution-table" role="table" aria-label="Current round contributions">
            <div className="contribution-table-head" role="row"><span role="columnheader">Member</span><span role="columnheader">Payment route</span><span role="columnheader">Trust status</span><span role="columnheader">Action</span></div>
            {circle.members.map((member) => {
              const canReport = circle.mode === "tracker" && member.accountId === accountId && ["awaiting", "late"].includes(member.contributionStatus);
              const canConfirm = circle.mode === "tracker" && role === "organizer" && member.contributionStatus === "reported";
              return <div className="contribution-table-row" role="row" key={member.id}><span className="matrix-member" role="cell"><i>{member.initials}</i><span><b>{member.name}{member.accountId === accountId ? " · You" : ""}</b><small>Position {member.payoutPosition}{member.role === "organizer" ? " · Organizer" : ""}</small></span></span><span role="cell">{member.paymentRail}</span><span role="cell"><em className={`trust-status status-${member.contributionStatus}`}>{contributionLabels[member.contributionStatus]}</em></span><span className="matrix-action" role="cell">{canReport ? <button type="button" disabled={loadingMember === member.id} onClick={() => updateContribution(member.id, "report")}>Report payment</button> : canConfirm ? <button type="button" disabled={loadingMember === member.id} onClick={() => updateContribution(member.id, "confirm")}>Confirm receipt</button> : <small>{member.contributionStatus === "verified" ? "Automatic" : "No action"}</small>}</span></div>;
            })}
          </div>
          {role === "organizer" ? <aside className="reminder-console"><div><p className="eyebrow">Friendly reminders</p><h3>Reduce chasing without shaming anyone.</h3><p>Scheduled for seven days before, two days before, and the due date. Only members still awaiting payment are contacted.</p></div><button className="button button-secondary" type="button" disabled={reminderLoading} onClick={sendReminders}>{reminderLoading ? "Queuing…" : "Send reminder preview"}</button></aside> : null}
        </section>
      ) : null}

      {view === "calendar" ? (
        <section className="payout-calendar">
          <div className="section-heading compact-heading"><div><p className="eyebrow">Full cycle</p><h2>Everyone can see whose turn is next.</h2></div><span className="testnet-badge">Rules accepted at join</span></div>
          <ol>{[...circle.members].sort((left, right) => left.payoutPosition - right.payoutPosition).map((member, index) => { const payoutDate = new Date(circle.nextDueDate); payoutDate.setUTCDate(payoutDate.getUTCDate() + index * (circle.cadence === "weekly" ? 7 : circle.cadence === "fortnightly" ? 14 : 30)); const active = member.payoutPosition === circle.currentRound; return <li className={active ? "active" : member.payoutPosition < circle.currentRound ? "complete" : ""} key={member.id}><span>{member.payoutPosition < circle.currentRound ? "✓" : member.payoutPosition}</span><div><b>{member.name}</b><small>{new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(payoutDate)}</small></div><strong>£{pot}</strong>{active ? <em>Current round</em> : null}</li>; })}</ol>
          <aside className="info-callout"><span aria-hidden="true">i</span><p><b>Payout order is part of the invitation.</b><br />Production changes will require explicit group approval and a visible audit trail.</p></aside>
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
