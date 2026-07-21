"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { CircleMode, SandboxCircle } from "@/lib/sandbox-store";

type Journey = "new" | "existing";
type CreatedCircle = { circle: SandboxCircle; inviteUrl: string };

const traditions = ["Ajo", "Esusu", "Paluwagan", "Pardna", "Chama", "Susu", "Tanda", "Our own tradition"] as const;
const stepNames = ["Starting point", "Protection level", "Circle rules", "Members", "Review"] as const;

export function CreateCircleForm() {
  const [step, setStep] = useState(0);
  const [journey, setJourney] = useState<Journey>("existing");
  const [mode, setMode] = useState<CircleMode>("tracker");
  const [name, setName] = useState("Market circle");
  const [tradition, setTradition] = useState("Ajo");
  const [amount, setAmount] = useState(50);
  const [cadence, setCadence] = useState<SandboxCircle["cadence"]>("weekly");
  const [currentRound, setCurrentRound] = useState(1);
  const [members, setMembers] = useState(["Grace", "Tola", "Bisi"]);
  const [newMember, setNewMember] = useState("");
  const [created, setCreated] = useState<CreatedCircle>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  function addMember() {
    const memberName = newMember.trim();
    if (!memberName || members.some((member) => member.toLowerCase() === memberName.toLowerCase())) return;
    setMembers((current) => [...current, memberName]);
    setNewMember("");
  }

  function moveMember(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= members.length) return;
    setMembers((current) => {
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < stepNames.length - 1) {
      setStep((current) => current + 1);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/circles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ journey, mode, name, tradition, contribution: amount, cadence, currentRound, members }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not create the circle");
      setCreated(body);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function copyInvite() {
    if (!created) return;
    await navigator.clipboard.writeText(created.inviteUrl);
    setCopied(true);
  }

  if (created) {
    return (
      <section className="batch4-success">
        <div className="success-copy">
          <span className="success-mark" aria-hidden="true">✓</span>
          <p className="eyebrow">Circle ready</p>
          <h2>{created.circle.name} is ready to invite.</h2>
          <p>{created.circle.mode === "tracker" ? "The Circle will organise records and reminders, but it will not move or verify money." : "Members can use familiar payment methods while settlement and circle rules remain visible."}</p>
          <div className="created-mode"><b>{created.circle.mode === "tracker" ? "Free tracker" : "Protected circle"}</b><span>{created.circle.members.length} members · £{created.circle.contribution} {created.circle.cadence}</span></div>
          <div className="button-row">
            <Link className="button button-primary" href={`/circles/${created.circle.id}`}>Open circle workspace</Link>
            <button className="button button-secondary" type="button" onClick={copyInvite}>{copied ? "Invite link copied ✓" : "Copy invite link"}</button>
          </div>
        </div>
        <aside className="invite-qr-card">
          <Image src={`/api/invites/${created.circle.inviteCode}/qr`} width={220} height={220} unoptimized alt={`QR code invitation for ${created.circle.name}`} />
          <b>Scan to review the rules</b>
          <code>{created.circle.inviteCode}</code>
          <small>No one joins until they see and accept the amount, schedule, mode, and payout order.</small>
        </aside>
      </section>
    );
  }

  return (
    <form className="batch4-create" onSubmit={submit}>
      <nav className="create-progress" aria-label="Circle setup progress">
        {stepNames.map((label, index) => <span className={index === step ? "current" : index < step ? "complete" : ""} key={label}><b>{index < step ? "✓" : index + 1}</b>{label}</span>)}
      </nav>

      <section className="create-stage">
        {step === 0 ? (
          <div className="choice-stage">
            <p className="eyebrow">Step 1 of 5</p><h2>Where is your circle today?</h2><p>Start fresh or bring the group, rules, and payout order you already use.</p>
            <div className="large-choice-grid">
              <label className={journey === "existing" ? "selected" : ""}><input type="radio" name="journey" checked={journey === "existing"} onChange={() => setJourney("existing")} /><span aria-hidden="true">↳</span><b>Bring an existing circle</b><small>Keep your people and current round. Replace the spreadsheet first.</small></label>
              <label className={journey === "new" ? "selected" : ""}><input type="radio" name="journey" checked={journey === "new"} onChange={() => { setJourney("new"); setCurrentRound(1); }} /><span aria-hidden="true">＋</span><b>Start a new circle</b><small>Agree every rule before the first contribution.</small></label>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="choice-stage">
            <p className="eyebrow">Step 2 of 5</p><h2>Choose how much The Circle should do.</h2><p>You can begin free and upgrade later. The trust labels always show what has—and has not—been verified.</p>
            <div className="mode-choice-grid">
              <label className={mode === "tracker" ? "selected" : ""}><input type="radio" name="mode" checked={mode === "tracker"} onChange={() => setMode("tracker")} /><span className="mode-tag">Free</span><h3>Tracker circle</h3><p>Keep paying by cash, bank, or mobile money outside the app.</p><ul><li>Shared payment record</li><li>Automatic reminders</li><li>Two-person confirmation</li></ul><small>Reported and confirmed do not mean bank-verified.</small></label>
              <label className={mode === "protected" ? "selected" : ""}><input type="radio" name="mode" checked={mode === "protected"} onChange={() => setMode("protected")} /><span className="mode-tag protected">Protected</span><h3>Protected circle</h3><p>Use an integrated payment route and rule-based settlement.</p><ul><li>Provider-verified payment</li><li>Security deposit protection</li><li>Automatic payout rules</li></ul><small>Production availability depends on country and regulated partners.</small></label>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="rules-stage">
            <p className="eyebrow">Step 3 of 5</p><h2>Record the rules everyone will accept.</h2><p>These details appear on the invitation before anyone joins.</p>
            <div className="onboarding-fields">
              <label>Circle name<input value={name} onChange={(event) => setName(event.target.value)} required maxLength={60} /></label>
              <label>Community tradition<select value={tradition} onChange={(event) => setTradition(event.target.value)}>{traditions.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Contribution amount<span className="input-prefix"><b>£</b><input value={amount} onChange={(event) => setAmount(Number(event.target.value))} type="number" min="10" max="10000" required /></span></label>
              <label>Payment rhythm<select value={cadence} onChange={(event) => setCadence(event.target.value as SandboxCircle["cadence"])}><option value="weekly">Weekly</option><option value="fortnightly">Every two weeks</option><option value="monthly">Monthly</option></select></label>
              {journey === "existing" ? <label>Current round<input value={currentRound} onChange={(event) => setCurrentRound(Number(event.target.value))} type="number" min="1" max={members.length + 1} required /></label> : null}
            </div>
            <aside className="plain-language-note">Once members join, changing the amount, frequency, or payout order should require group approval. Batch 4 records the agreed starting rules; production voting arrives with persistent membership.</aside>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="members-stage">
            <p className="eyebrow">Step 4 of 5</p><h2>Add people in payout order.</h2><p>You are the organiser and start at position one. Move invited members until the order matches your agreement.</p>
            <div className="member-input-row"><input aria-label="Member name" value={newMember} onChange={(event) => setNewMember(event.target.value)} placeholder="Add a member by name" /><button type="button" onClick={addMember}>Add member</button></div>
            <ol className="payout-order-editor">
              <li><span>1</span><div><b>You</b><small>Organizer · confirmed account</small></div></li>
              {members.map((member, index) => <li key={member}><span>{index + 2}</span><div><b>{member}</b><small>Invitation pending</small></div><div className="order-controls"><button aria-label={`Move ${member} earlier`} disabled={index === 0} type="button" onClick={() => moveMember(index, -1)}>↑</button><button aria-label={`Move ${member} later`} disabled={index === members.length - 1} type="button" onClick={() => moveMember(index, 1)}>↓</button><button aria-label={`Remove ${member}`} type="button" onClick={() => setMembers((current) => current.filter((item) => item !== member))}>×</button></div></li>)}
            </ol>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="review-stage">
            <p className="eyebrow">Step 5 of 5</p><h2>One clear agreement before invitations go out.</h2><p>Review the exact experience members will be asked to accept.</p>
            <div className="review-summary-grid"><div><span>Starting point</span><b>{journey === "existing" ? `Existing circle · Round ${currentRound}` : "New circle"}</b></div><div><span>Protection</span><b>{mode === "tracker" ? "Tracker only" : "Protected settlement"}</b></div><div><span>Contribution</span><b>£{amount} {cadence}</b></div><div><span>Group pot</span><b>£{amount * (members.length + 1)}</b></div><div><span>Tradition</span><b>{tradition}</b></div><div><span>Members</span><b>{members.length + 1}</b></div></div>
            <div className={`trust-contract ${mode}`}><b>{mode === "tracker" ? "What tracker mode means" : "What protected mode means"}</b><p>{mode === "tracker" ? "The Circle records what members report and what the organiser confirms. It does not see the bank transfer, cash, or mobile-money payment and does not guarantee it." : "A payment becomes verified only after provider settlement. The production version requires regulated partners, real authentication, KYC, and audited contracts."}</p></div>
            <div className="final-order"><span>Payout order</span><p>{["You", ...members].map((member, index) => <b key={member}>{index + 1}. {member}</b>)}</p></div>
          </div>
        ) : null}

        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <footer className="create-actions">
          {step > 0 ? <button className="button button-secondary" type="button" onClick={() => setStep((current) => current - 1)}>Back</button> : <span />}
          <button className="button button-primary" type="submit" disabled={loading || !name.trim() || members.length < 1}>{step === stepNames.length - 1 ? loading ? "Creating circle…" : "Create circle and invitation" : "Continue"}</button>
        </footer>
      </section>
    </form>
  );
}
