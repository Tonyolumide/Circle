"use client";

import { useMemo, useState } from "react";
import type { SavingsGoal } from "@/lib/circle-goals";
import { currencyOptions, formatMoney, type SupportedCurrency } from "@/lib/currency";
import { cycleLength } from "@/lib/circle-terms";
import type { TrustLevel } from "@/lib/sandbox-store";

type DiscoverableCircle = {
  id: string;
  name: string;
  tradition: string;
  goal: SavingsGoal;
  goalDescription: string;
  contribution: number;
  currency: SupportedCurrency;
  cadence: "weekly" | "fortnightly" | "monthly";
  memberCount: number;
  targetMembers: number;
  targetAmount: number;
  currentRound: number;
  trust: { level: TrustLevel; completedPayments: number };
};

type TrustSummary = { level: TrustLevel; completedPayments: number; circleCount: number };

const trustRanks: Record<TrustLevel, number> = { new: 0, building: 1, established: 2 };

export function CircleDiscovery({ initialCircles, preferredCurrency, userTrust }: { initialCircles: DiscoverableCircle[]; preferredCurrency: SupportedCurrency; userTrust: TrustSummary }) {
  const [filterCurrency, setFilterCurrency] = useState<SupportedCurrency | "All">("All");
  const [query, setQuery] = useState("");
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [matchCurrency, setMatchCurrency] = useState<SupportedCurrency>(preferredCurrency);
  const [maxPayment, setMaxPayment] = useState("");
  const [preferredCadence, setPreferredCadence] = useState<DiscoverableCircle["cadence"] | "Any">("Any");
  const [preferredGoal, setPreferredGoal] = useState<SavingsGoal | "Any">("Any");
  const [joining, setJoining] = useState("");
  const [reviewing, setReviewing] = useState("");
  const [error, setError] = useState("");
  const ranked = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return initialCircles
      .filter((circle) => filterCurrency === "All" || circle.currency === filterCurrency)
      .filter((circle) => !normalizedQuery || [circle.name, circle.goal, circle.goalDescription, circle.currency, circle.cadence, String(circle.contribution), String(circle.targetAmount)].some((value) => value.toLowerCase().includes(normalizedQuery)))
      .map((circle) => {
        let earned = 0;
        let possible = 40;
        const reasons: string[] = [];
        if (circle.currency === matchCurrency) {
          earned += 30;
          reasons.push(`${matchCurrency} currency`);
        }
        const trustDifference = Math.abs(trustRanks[circle.trust.level] - trustRanks[userTrust.level]);
        if (trustDifference === 0) {
          earned += 10;
          reasons.push("similar trust history");
        } else if (trustDifference === 1) {
          earned += 5;
        }
        const numericBudget = Number(maxPayment);
        if (maxPayment && Number.isFinite(numericBudget)) {
          possible += 25;
          if (circle.contribution <= numericBudget) {
            earned += 25;
            reasons.push("within your budget");
          }
        }
        if (preferredCadence !== "Any") {
          possible += 20;
          if (circle.cadence === preferredCadence) {
            earned += 20;
            reasons.push(`${preferredCadence} schedule`);
          }
        }
        if (preferredGoal !== "Any") {
          possible += 15;
          if (circle.goal === preferredGoal) {
            earned += 15;
            reasons.push(preferredGoal.toLowerCase());
          }
        }
        return { circle, matchScore: Math.round((earned / possible) * 100), reasons };
      })
      .sort((left, right) => assistantOpen ? right.matchScore - left.matchScore : 0);
  }, [assistantOpen, filterCurrency, initialCircles, matchCurrency, maxPayment, preferredCadence, preferredGoal, query, userTrust.level]);

  async function join(circleId: string) {
    setJoining(circleId);
    setError("");
    try {
      const response = await fetch(`/api/circles/${circleId}/join`, { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not join this circle");
      window.location.assign(`/circles/${circleId}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not join this circle");
      setJoining("");
    }
  }

  return (
    <>
      <section className="discovery-principles">
        <div><span aria-hidden="true">◎</span><p><b>Match by goal</b><small>Find people saving toward the same outcome.</small></p></div>
        <div><span aria-hidden="true">✓</span><p><b>Protected payments</b><small>Every circle available for matching uses verified settlement.</small></p></div>
        <div><span aria-hidden="true">≡</span><p><b>Rules before joining</b><small>See the amount, rhythm, capacity, and current round first.</small></p></div>
      </section>

      <section className="circle-search-tools">
        <label className="circle-search">
          <span aria-hidden="true">⌕</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, amount, payout, or purpose" aria-label="Search open circles" />
          {query ? <button type="button" onClick={() => setQuery("")}>Clear</button> : null}
        </label>
        <button className={`match-assistant-toggle ${assistantOpen ? "active" : ""}`} type="button" onClick={() => setAssistantOpen((current) => !current)}><span aria-hidden="true">✦</span>{assistantOpen ? "Hide Match Assistant" : "Match me to a circle"}</button>
      </section>

      {assistantOpen ? (
        <section className="match-assistant">
          <div className="match-assistant-heading"><div><p className="eyebrow">Match Assistant</p><h2>Tell us what works for you.</h2><p>Results update using your choices and Circle payment history. Your wallet balance, contacts, and private messages are never used.</p></div><span className={`trust-level trust-${userTrust.level}`}>{userTrust.level === "new" ? "New member" : userTrust.level === "building" ? "Trust building" : "Established history"}</span></div>
          <div className="match-preferences">
            <label>Currency<select value={matchCurrency} onChange={(event) => setMatchCurrency(event.target.value as SupportedCurrency)}>{currencyOptions.map((item) => <option value={item.code} key={item.code}>{item.symbol} {item.label}</option>)}</select></label>
            <label>Most I can pay each time<input type="number" min="1" value={maxPayment} onChange={(event) => setMaxPayment(event.target.value)} placeholder="No limit set" /></label>
            <label>How often?<select value={preferredCadence} onChange={(event) => setPreferredCadence(event.target.value as DiscoverableCircle["cadence"] | "Any")}><option value="Any">Any schedule</option><option value="weekly">Weekly</option><option value="fortnightly">Every two weeks</option><option value="monthly">Monthly</option></select></label>
            <label>What are you saving for?<select value={preferredGoal} onChange={(event) => setPreferredGoal(event.target.value as SavingsGoal | "Any")}><option value="Any">Any reason</option><option value="Emergency fund">Emergency fund</option><option value="Home deposit">Home deposit</option><option value="Education">Education</option><option value="Business">Business</option><option value="Travel">Travel</option><option value="Wedding">Wedding</option><option value="Family support">Family support</option><option value="General savings">General savings</option></select></label>
          </div>
          <p className="match-explanation"><b>How trust works:</b> your level grows only through provider-checked or organizer-confirmed contributions. It is used to find groups with similar experience—not to block access.</p>
        </section>
      ) : null}

      <nav className="goal-filters" aria-label="Filter circles by currency">
        <button className={filterCurrency === "All" ? "active" : ""} type="button" onClick={() => setFilterCurrency("All")}>All currencies</button>
        {currencyOptions.map((item) => <button className={filterCurrency === item.code ? "active" : ""} type="button" onClick={() => setFilterCurrency(item.code)} key={item.code}>{item.symbol} {item.label}</button>)}
      </nav>

      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {ranked.length ? (
        <section className="discovery-grid">
          {ranked.map(({ circle, matchScore, reasons }) => {
            const spaces = circle.targetMembers - circle.memberCount;
            return (
              <article className="discovery-card" key={circle.id}>
                <div className="discovery-card-top"><span>Receive {formatMoney(circle.targetAmount, circle.currency)}</span><em>{assistantOpen ? `${matchScore}% match` : `${spaces} ${spaces === 1 ? "place" : "places"} left`}</em></div>
                <div className="discovery-card-title"><div>{circle.name.split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase()}</div><span><h2>{circle.name}</h2><p>{circle.tradition} · Protected circle</p></span></div>
                <p className="discovery-description">{circle.goalDescription || `Save consistently with others working toward ${circle.goal.toLowerCase()}.`}</p>
                <dl className="money-match-terms">
                  <div><dt>You pay</dt><dd>{formatMoney(circle.contribution, circle.currency)} {circle.cadence}</dd></div>
                  <div><dt>You receive</dt><dd>{formatMoney(circle.targetAmount, circle.currency)}</dd></div>
                  <div><dt>Full cycle</dt><dd>{cycleLength(circle.targetMembers, circle.cadence)}</dd></div>
                  <div><dt>Group</dt><dd>{circle.memberCount} of {circle.targetMembers} joined</dd></div>
                </dl>
                <div className="discovery-safety"><span aria-hidden="true">i</span><small>Goal matching does not mean personal trust or endorsement. Review the rules and only join if the commitment suits you.</small></div>
                {assistantOpen ? <div className="match-reasons"><b>Why this matches</b><p>{reasons.length ? reasons.map((reason) => <span key={reason}>✓ {reason}</span>) : <span>Adjust your preferences for a closer match.</span>}</p><small>Group history: {circle.trust.completedPayments} checked contribution{circle.trust.completedPayments === 1 ? "" : "s"} · {circle.trust.level}</small></div> : null}
                {reviewing === circle.id ? (
                  <div className="discovery-join-confirm">
                    <p><b>Before you join</b><span>You agree to pay {formatMoney(circle.contribution, circle.currency)} {circle.cadence} for {cycleLength(circle.targetMembers, circle.cadence)}. You receive {formatMoney(circle.targetAmount, circle.currency)} on your payout turn. Joining does not take payment now.</span></p>
                    <div><button className="button button-secondary" type="button" disabled={Boolean(joining)} onClick={() => setReviewing("")}>Not yet</button><button className="button button-primary" type="button" disabled={Boolean(joining)} onClick={() => void join(circle.id)}>{joining === circle.id ? "Joining…" : "I understand—join"}</button></div>
                  </div>
                ) : (
                  <button className="button button-primary full-button" type="button" disabled={Boolean(joining)} onClick={() => setReviewing(circle.id)}>Review before joining</button>
                )}
              </article>
            );
          })}
        </section>
      ) : (
        <section className="empty-circles"><span aria-hidden="true">◎</span><h2>No open circles in this currency yet.</h2><p>Create a circle with the amount, payout, and timeline you want.</p></section>
      )}
    </>
  );
}
