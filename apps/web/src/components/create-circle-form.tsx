"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CircleModeGuide } from "@/components/circle-mode-guide";
import { requiredDepositRoundsForPosition, type SandboxCircle } from "@/lib/sandbox-store";
import { currencyOptions, currencySymbol, formatMoney, type SupportedCurrency } from "@/lib/currency";
import { savingsGoals, type SavingsGoal } from "@/lib/circle-goals";
import { cycleLength } from "@/lib/circle-terms";

type Journey = "new" | "existing";
type CreatedCircle = { circle: SandboxCircle; inviteUrl: string };

const traditions = ["Ajo", "Esusu", "Paluwagan", "Pardna", "Chama", "Susu", "Tanda", "Our own tradition"] as const;
const stepNames = ["Starting point", "Circle rules", "Members", "Review"] as const;

export function CreateCircleForm() {
  const [step, setStep] = useState(0);
  const [journey, setJourney] = useState<Journey>("existing");
  const mode = "protected" as const;
  const [name, setName] = useState("Market circle");
  const [tradition, setTradition] = useState("Ajo");
  const [visibility, setVisibility] = useState<SandboxCircle["visibility"]>("private");
  const [goal, setGoal] = useState<SavingsGoal>("General savings");
  const [goalDescription, setGoalDescription] = useState("");
  const [amount, setAmount] = useState(20_000);
  const [targetAmount, setTargetAmount] = useState(200_000);
  const [currency, setCurrency] = useState<SupportedCurrency>("NGN");
  const [cadence, setCadence] = useState<SandboxCircle["cadence"]>("weekly");
  const [currentRound, setCurrentRound] = useState(1);
  const [members, setMembers] = useState(["Grace", "Tola", "Bisi"]);
  const [newMember, setNewMember] = useState("");
  const [created, setCreated] = useState<CreatedCircle>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const calculatedMembers = amount > 0 ? targetAmount / amount : 0;
  const targetMembers = Number.isInteger(calculatedMembers) ? calculatedMembers : 0;
  const validMoneyGoal = targetMembers >= 2 && targetMembers <= 20 && targetMembers >= members.length + 1;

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
        body: JSON.stringify({ journey, mode, name, tradition, visibility, goal, goalDescription, targetMembers, targetAmount, contribution: amount, currency, cadence, currentRound, members }),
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
          <h2>{created.circle.visibility === "discoverable" ? `${created.circle.name} is now open to matching.` : `${created.circle.name} is ready to invite.`}</h2>
          <p>{created.circle.visibility === "discoverable" ? "People with the same savings goal can now find the circle, review the commitment, and choose whether to join." : "Members can use the in-app wallet while settlement, safeguards, and circle rules remain visible."}</p>
          <div className="created-mode"><b>Protected circle</b><span>{created.circle.members.length} members · {formatMoney(created.circle.contribution, created.circle.currency)} {created.circle.cadence}</span></div>
          <div className="button-row">
            <Link className="button button-primary" href={`/circles/${created.circle.id}`}>Open circle workspace</Link>
            <button className="button button-secondary" type="button" onClick={copyInvite}>{copied ? "Invite link copied ✓" : "Copy invite link"}</button>
          </div>
        </div>
        <aside className="invite-qr-card">
          <Image src={`/api/invites/${created.circle.inviteCode}/qr`} width={220} height={220} unoptimized alt={`QR code invitation for ${created.circle.name}`} />
          <b>Scan to review the rules</b>
          <code>{created.circle.inviteCode}</code>
          <small>No one joins until they see and accept the amount, schedule, safeguards, and payout order.</small>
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
            <p className="eyebrow">Step 1 of 4</p><h2>Where is your circle today?</h2><p>Every circle uses Protected payments. Start fresh or migrate the group and rules you already use.</p>
            <div className="large-choice-grid">
              <label className={journey === "existing" ? "selected" : ""}><input type="radio" name="journey" checked={journey === "existing"} onChange={() => setJourney("existing")} /><span aria-hidden="true">↳</span><b>Bring an existing circle</b><small>Keep your people, rules, payout order, and current round. Everyone accepts Protected payments before activation.</small></label>
              <label className={journey === "new" ? "selected" : ""}><input type="radio" name="journey" checked={journey === "new"} onChange={() => { setJourney("new"); setCurrentRound(1); }} /><span aria-hidden="true">＋</span><b>Start a new circle</b><small>Set the rules and use Protected payments from the beginning.</small></label>
            </div>
            <aside className="plain-language-note">Member Protected means wallet payments, provider verification, and refundable deposits sized by payout risk: earlier positions provide more cover than later positions. There is no external guarantor, so an uncovered miss pauses the circle before anyone is underpaid.</aside>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="rules-stage">
            <p className="eyebrow">Step 2 of 4</p><h2>Set the commitment clearly.</h2><p>Everyone sees these details before deciding whether to join.</p>
            <div className="onboarding-fields">
              <label>Circle name<input value={name} onChange={(event) => setName(event.target.value)} required maxLength={60} /></label>
              <label>Community tradition<select value={tradition} onChange={(event) => setTradition(event.target.value)}>{traditions.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Reason for saving<select value={goal} onChange={(event) => setGoal(event.target.value as SavingsGoal)}>{savingsGoals.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Who can join?<select value={visibility} onChange={(event) => setVisibility(event.target.value as SandboxCircle["visibility"])}><option value="private">Invitation only</option><option value="discoverable">People with the same goal</option></select></label>
              <label>Currency<select value={currency} onChange={(event) => setCurrency(event.target.value as SupportedCurrency)}>{currencyOptions.map((option) => <option value={option.code} key={option.code}>{option.symbol} {option.label} ({option.code})</option>)}</select></label>
              <label>Each member pays<span className="input-prefix"><b>{currencySymbol(currency)}</b><input value={amount} onChange={(event) => setAmount(Number(event.target.value))} type="number" min="10" max="10000000" required /></span></label>
              <label>Each member receives<span className="input-prefix"><b>{currencySymbol(currency)}</b><input value={targetAmount} onChange={(event) => setTargetAmount(Number(event.target.value))} type="number" min={amount * 2} max={amount * 20} required /></span></label>
              <label>Payment rhythm<select value={cadence} onChange={(event) => setCadence(event.target.value as SandboxCircle["cadence"])}><option value="weekly">Weekly</option><option value="fortnightly">Every two weeks</option><option value="monthly">Monthly</option></select></label>
              <div className={`money-goal-summary wide-field ${validMoneyGoal ? "" : "invalid"}`}>
                {validMoneyGoal ? <><span aria-hidden="true">✓</span><p><b>{targetMembers} members · {cycleLength(targetMembers, cadence)}</b><small>Each person pays {formatMoney(amount, currency)} {cadence} and receives {formatMoney(targetAmount, currency)} once. Entry closes when all {targetMembers} places are filled.</small></p></> : <><span aria-hidden="true">!</span><p><b>Choose a payout that divides evenly</b><small>The payout must equal between 2 and 20 contributions and allow a place for every member already listed.</small></p></>}
              </div>
              {visibility === "discoverable" ? <label className="wide-field">Optional note<input value={goalDescription} onChange={(event) => setGoalDescription(event.target.value)} maxLength={180} placeholder="Add anything people should know before joining" /></label> : null}
              {journey === "existing" ? <label>Current round<input value={currentRound} onChange={(event) => setCurrentRound(Number(event.target.value))} type="number" min="1" max={members.length + 1} required /></label> : null}
            </div>
            <aside className="plain-language-note">{visibility === "discoverable" ? "Goal matching introduces people who want the same outcome; it is not a personal endorsement. Every circle uses protected settlement, visible rules, capacity limits, and the same status labels for everyone." : journey === "existing" ? "Your existing agreement is being migrated into Protected mode. Every member must review the rules, set up their wallet, and provide the security deposit before the circle can activate." : "Once members join, changing the amount, frequency, or payout order should require group approval. Everyone accepts the same Protected rules before activation."}</aside>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="members-stage">
            <p className="eyebrow">Step 3 of 4</p><h2>{visibility === "discoverable" ? "Invite anyone you already know." : "Add people in payout order."}</h2><p>{visibility === "discoverable" ? "This is optional. Any remaining places can be filled by people who find the circle through the shared goal." : "You are the organiser and start at position one. Move invited members until the order matches your agreement."}</p>
            <div className="member-input-row"><input aria-label="Member name" value={newMember} onChange={(event) => setNewMember(event.target.value)} placeholder="Add a member by name" /><button type="button" onClick={addMember}>Add member</button></div>
            <ol className="payout-order-editor">
              <li><span>1</span><div><b>You</b><small>Organizer · {requiredDepositRoundsForPosition(1, targetMembers)}-contribution refundable deposit</small></div></li>
              {members.map((member, index) => <li key={member}><span>{index + 2}</span><div><b>{member}</b><small>Invitation pending · {requiredDepositRoundsForPosition(index + 2, targetMembers)}-contribution refundable deposit</small></div><div className="order-controls"><button aria-label={`Move ${member} earlier`} disabled={index === 0} type="button" onClick={() => moveMember(index, -1)}>↑</button><button aria-label={`Move ${member} later`} disabled={index === members.length - 1} type="button" onClick={() => moveMember(index, 1)}>↓</button><button aria-label={`Remove ${member}`} type="button" onClick={() => setMembers((current) => current.filter((item) => item !== member))}>×</button></div></li>)}
            </ol>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="review-stage">
            <p className="eyebrow">Step 4 of 4</p><h2>Review everything before the circle opens.</h2><p>This is the Protected commitment every invited or matched member will see.</p>
            <div className="review-summary-grid"><div><span>Starting point</span><b>{journey === "existing" ? `Migrated circle · Round ${currentRound}` : "New circle"}</b></div><div><span>Refundable deposit</span><b>1–3 contributions by payout position</b></div><div><span>Each member pays</span><b>{formatMoney(amount, currency)} {cadence}</b></div><div><span>Each member receives</span><b>{formatMoney(targetAmount, currency)}</b></div><div><span>Complete group</span><b>{targetMembers} members · {cycleLength(targetMembers, cadence)}</b></div><div><span>Final-position bonus</span><b>{formatMoney(Math.round(amount * 0.02 * 100) / 100, currency)} from reward pool</b></div></div>
            <CircleModeGuide mode={mode} currency={currency} compact />
            <div className="final-order"><span>Payout order</span><p>{["You", ...members].map((member, index) => <b key={member}>{index + 1}. {member}</b>)}</p></div>
          </div>
        ) : null}

        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <footer className="create-actions">
          {step > 0 ? <button className="button button-secondary" type="button" onClick={() => setStep((current) => current - 1)}>Back</button> : <span />}
          <button className="button button-primary" type="submit" disabled={loading || !name.trim() || !validMoneyGoal || (visibility === "private" && members.length < 1)}>{step === stepNames.length - 1 ? loading ? "Creating circle…" : visibility === "discoverable" ? "Create and publish circle" : "Create circle and invitation" : "Continue"}</button>
        </footer>
      </section>
    </form>
  );
}
