"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

type Account = {
  name: string;
  protectedAccount: string;
};

const steps = ["Welcome", "Your details", "Payment access", "Protection"];

export function OnboardingFlow({ nextPath }: { nextPath: string }) {
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [account, setAccount] = useState<Account | null>(null);
  const [details, setDetails] = useState({ name: "", email: "", phone: "", country: "United Kingdom" });

  async function complete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(details),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not create account");
      setAccount(body.account);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  if (account) {
    return (
      <section className="onboarding-complete">
        <span className="success-mark" aria-hidden="true">✓</span>
        <p className="eyebrow">Account ready</p>
        <h2>Welcome, {account.name}.</h2>
        <p>Your account and in-app wallet are ready. You can now find people with the same savings goal, join with an invitation, or start your own circle.</p>
        <details className="protected-account-details">
          <summary>View technical sandbox account</summary>
          <div className="protected-account-card">
            <span>Your protected account</span>
            <code>{account.protectedAccount}</code>
            <small>This demonstration address cannot sign or hold real funds.</small>
          </div>
        </details>
        <div className="button-row">
          <Link className="button button-primary" href={nextPath === "/" ? "/discover" : nextPath}>{nextPath.startsWith("/join/") ? "Continue to invitation" : "Find a circle"}</Link>
          <Link className="button button-secondary" href="/create">Start my own circle</Link>
        </div>
      </section>
    );
  }

  return (
    <div className="onboarding-shell">
      <aside className="onboarding-steps" aria-label="Onboarding progress">
        <p className="eyebrow">Getting started</p>
        <h2>Four clear steps.</h2>
        <ol>
          {steps.map((label, index) => (
            <li className={index === step ? "current" : index < step ? "complete" : ""} key={label}>
              <span>{index < step ? "✓" : index + 1}</span>
              <div><b>{label}</b><small>{index < step ? "Completed" : index === step ? "You are here" : "Up next"}</small></div>
            </li>
          ))}
        </ol>
        <div className="sandbox-safety"><b>Safe to explore</b><p>This setup uses demonstration identity and money only.</p></div>
      </aside>

      <form className="onboarding-stage" onSubmit={complete}>
        {step === 0 ? (
          <div className="stage-content">
            <p className="eyebrow">Step 1 of 4</p>
            <h1>Reach a savings goal with the right circle.</h1>
            <p>Join people saving toward the same outcome, or create a private circle for people you already know.</p>
            <div className="explanation-list">
              <div><span>1</span><p><b>Find a circle that suits you</b><small>Compare the goal, amount, schedule, and available places.</small></p></div>
              <div><span>2</span><p><b>Review everything before joining</b><small>See your commitment and the payout order first.</small></p></div>
              <div><span>3</span><p><b>Add money and pay clearly</b><small>Use bank transfer, card, mobile money, or optional USDC.</small></p></div>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="stage-content">
            <p className="eyebrow">Step 2 of 4</p>
            <h1>Tell us how to recognise you.</h1>
            <p>Production accounts will use a regulated identity provider. These details stay inside this local sandbox.</p>
            <div className="onboarding-fields">
              <label>Full name<input value={details.name} onChange={(event) => setDetails({ ...details, name: event.target.value })} required /></label>
              <label>Email address<input type="email" value={details.email} onChange={(event) => setDetails({ ...details, email: event.target.value })} required /></label>
              <label>Phone number<input value={details.phone} onChange={(event) => setDetails({ ...details, phone: event.target.value })} required /></label>
              <label>Country<select value={details.country} onChange={(event) => setDetails({ ...details, country: event.target.value })}><option>United Kingdom</option><option>Nigeria</option><option>Ghana</option><option>Kenya</option><option>United States</option></select></label>
            </div>
            <aside className="privacy-note"><span aria-hidden="true">i</span><p><b>Why we ask</b><br />Country determines available bank and mobile-money options. Phone and email support login, recovery, and payment alerts.</p></aside>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="stage-content">
            <p className="eyebrow">Step 3 of 4</p>
            <h1>Choose your usual way to add money.</h1>
            <p>This is only a preference. You can use a different method whenever you deposit.</p>
            <div className="onboarding-payment-grid">
              <label><input type="radio" name="payment" defaultChecked /><span>£</span><b>Bank transfer</b><small>Recommended · predictable and low cost</small></label>
              <label><input type="radio" name="payment" /><span>▣</span><b>Debit card</b><small>Fast · provider fee may apply</small></label>
              <label><input type="radio" name="payment" /><span>▤</span><b>Mobile money</b><small>Shown only where supported</small></label>
              <label><input type="radio" name="payment" /><span>◇</span><b>USDC stablecoin</b><small>Optional · volatile crypto is not accepted</small></label>
            </div>
            <p className="plain-language-note">You will always see the exact amount, fee, and expected completion time before confirming.</p>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="stage-content">
            <p className="eyebrow">Step 4 of 4</p>
            <h1>Your in-app wallet is set up for you.</h1>
            <p>Add money, see your balance, and pay a circle from one place. Connecting a separate crypto wallet is always optional.</p>
            <div className="protection-diagram">
              <div><span>ADD</span><b>Choose how to deposit</b><small>Bank, card, mobile money, or USDC</small></div>
              <i>→</i>
              <div><span>WALLET</span><b>Your available balance</b><small>Money ready for a circle</small></div>
              <i>→</i>
              <div><span>PAY</span><b>Your savings circle</b><small>You choose when to contribute</small></div>
            </div>
            <div className="consent-list">
              <label><input type="checkbox" required /> I understand this is a sandbox and cannot accept real money.</label>
              <label><input type="checkbox" required /> I understand deposits, wallet balances, and payouts are simulated.</label>
            </div>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
          </div>
        ) : null}

        <footer className="onboarding-actions">
          {step > 0 ? <button className="button button-secondary" type="button" onClick={() => setStep((current) => current - 1)}>Back</button> : <span />}
          {step < 3 ? <button className="button button-primary" type="button" onClick={() => setStep((current) => current + 1)}>Continue</button> : <button className="button button-primary" type="submit" disabled={loading}>{loading ? "Creating account…" : "Create sandbox account"}</button>}
        </footer>
      </form>
    </div>
  );
}
