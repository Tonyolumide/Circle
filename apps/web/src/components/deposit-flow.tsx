"use client";

import Link from "next/link";
import { useState } from "react";
import type { FiatQuote, PaymentMethod, PaymentSession } from "@/lib/payments/types";
import type { SandboxCircle } from "@/lib/sandbox-store";

const methodCopy: Record<PaymentMethod, { title: string; description: string; icon: string }> = {
  bank_transfer: { title: "Bank transfer", description: "No sandbox fee · usually within 2 hours", icon: "£" },
  debit_card: { title: "Debit card", description: "Usually instant · provider fee applies", icon: "▣" },
  mobile_money: { title: "Mobile money", description: "Availability depends on your country", icon: "▤" },
  wallet: { title: "Crypto wallet", description: "Contribute USDC directly", icon: "◇" },
};

type FlowStep = "method" | "review" | "instructions";
const stepNumbers: Record<FlowStep, number> = { method: 1, review: 2, instructions: 3 };

type SettlementResult = {
  id: string;
  simulatedTransactionHash: string;
  onchain?: GiwaContributionRecord;
  steps: Array<{ key: string; label: string; detail: string; completedAt: string }>;
};

type GiwaContributionRecord = {
  network: "GIWA Sepolia";
  chainId: 91342;
  status: "confirmed";
  transactionHash: string;
  explorerUrl: string;
  blockNumber: number;
  contractAddress: string;
  confirmedAt: string;
  testnet: true;
};

type GiwaState = "ready" | "submitting" | "confirmed" | "not_configured" | "unavailable" | "unfunded" | "failed";

export function DepositFlow({ circle }: { circle: SandboxCircle }) {
  const [step, setStep] = useState<FlowStep>("method");
  const [method, setMethod] = useState<PaymentMethod>("bank_transfer");
  const [quote, setQuote] = useState<FiatQuote | null>(null);
  const [session, setSession] = useState<PaymentSession | null>(null);
  const [settlement, setSettlement] = useState<SettlementResult | null>(null);
  const [giwaRecord, setGiwaRecord] = useState<GiwaContributionRecord | null>(null);
  const [giwaState, setGiwaState] = useState<GiwaState>("ready");
  const [giwaMessage, setGiwaMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const stepNumber = stepNumbers[step];

  async function getQuote() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/fiat/quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ circleId: circle.id, amount: circle.contribution, currency: "GBP", method }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not create quote");
      setQuote(body);
      setStep("review");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function createSession() {
    if (!quote) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/fiat/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(quote),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not create payment session");
      setSession(body);
      setStep("instructions");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function simulateSettlement() {
    if (!session || !quote) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/settlements", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          paymentSessionId: session.id,
          providerEventId: `demo_${session.id}`,
          circleId: circle.id,
          amount: quote.amount,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not simulate settlement");
      setSettlement(body.record);
      setGiwaRecord(body.record.onchain ?? null);
      setGiwaState(body.record.onchain ? "confirmed" : "ready");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function recordOnGiwa() {
    if (!settlement) return;
    setGiwaState("submitting");
    setGiwaMessage("");
    try {
      const response = await fetch("/api/transactions/sponsor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ settlementId: settlement.id }),
      });
      const body = await response.json();
      if (!response.ok) {
        const stateByCode: Record<string, GiwaState> = {
          GIWA_NOT_CONFIGURED: "not_configured",
          GIWA_UNAVAILABLE: "unavailable",
          GIWA_RELAYER_UNFUNDED: "unfunded",
        };
        setGiwaState(stateByCode[body.code] ?? "failed");
        setGiwaMessage(body.error ?? "The GIWA testnet record could not be created");
        return;
      }
      setGiwaRecord(body.record);
      setGiwaState("confirmed");
    } catch (caught) {
      setGiwaState("failed");
      setGiwaMessage(caught instanceof Error ? caught.message : "The GIWA testnet record could not be created");
    }
  }

  return (
    <div className="deposit-layout">
      <section className="deposit-card">
        <div className="flow-progress" aria-label={`Step ${stepNumber} of 3`}>
          {[1, 2, 3].map((item) => <span className={item <= stepNumber ? "active" : ""} key={item} />)}
        </div>

        {step === "method" ? (
          <>
            <p className="eyebrow">Step 1 of 3</p>
            <h2>How would you like to pay?</h2>
            <p>Choose what feels familiar. The circle receives the same contribution either way.</p>
            <div className="payment-methods" role="radiogroup" aria-label="Payment method">
              {(Object.keys(methodCopy) as PaymentMethod[]).map((key) => (
                <button className={method === key ? "selected" : ""} key={key} type="button" role="radio" aria-checked={method === key} onClick={() => setMethod(key)}>
                  <span className="method-icon" aria-hidden="true">{methodCopy[key].icon}</span>
                  <span><b>{methodCopy[key].title}</b><small>{methodCopy[key].description}</small></span>
                  <i aria-hidden="true">{method === key ? "●" : "○"}</i>
                </button>
              ))}
            </div>
            {method === "wallet" ? <div className="wallet-note">The wallet route uses GIWA Sepolia test assets. A wallet is never required for the bank, card, or mobile-money routes.</div> : null}
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <button className="button button-primary full-button" type="button" disabled={loading} onClick={getQuote}>{loading ? "Preparing quote…" : "Continue"}</button>
          </>
        ) : null}

        {step === "review" && quote ? (
          <>
            <button className="back-button" type="button" onClick={() => setStep("method")}>← Back</button>
            <p className="eyebrow">Step 2 of 3</p>
            <h2>Review your contribution</h2>
            <div className="quote-panel">
              <div><span>Circle contribution</span><b>£{quote.amount.toFixed(2)}</b></div>
              <div><span>Payment partner fee</span><b>{quote.fee === 0 ? "£0.00" : `£${quote.fee.toFixed(2)}`}</b></div>
              <div className="quote-total"><span>Total from your bank</span><strong>£{quote.total.toFixed(2)}</strong></div>
            </div>
            <div className="settlement-copy"><span aria-hidden="true">◷</span><p><b>{quote.settlement}</b><br />Your contribution is marked paid only after confirmed settlement.</p></div>
            <div className="safety-copy"><span aria-hidden="true">✓</span><p>The payment partner handles bank details and identity checks. The Circle receives a settlement confirmation, not your banking credentials.</p></div>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <button className="button button-primary full-button" type="button" disabled={loading} onClick={createSession}>{loading ? "Creating secure instructions…" : "Get payment instructions"}</button>
          </>
        ) : null}

        {step === "instructions" && quote && session ? (
          <>
            <span className="sandbox-banner">Sandbox · do not send real money</span>
            <p className="eyebrow">Step 3 of 3</p>
            <h2>Your bank transfer is ready</h2>
            <p>Use these demonstration details to preview the production experience.</p>
            <div className="bank-details">
              <div><span>Account name</span><b>{session.instructions.accountName}</b></div>
              <div><span>Sort code</span><b className="mono">{session.instructions.sortCode}</b></div>
              <div><span>Account number</span><b className="mono">{session.instructions.accountNumber}</b></div>
              <div className="reference-row"><span>Reference</span><b className="mono">{session.reference}</b></div>
            </div>
            <p className="warning-copy">{session.instructions.message}</p>
            {!settlement ? (
              <>
                <div className="pending-state"><span className="pending-dot" /><p><b>Waiting for sandbox payment</b><br />The real service would update automatically through a signed provider webhook.</p></div>
                {error ? <p className="form-error" role="alert">{error}</p> : null}
                <button className="button button-primary full-button" type="button" disabled={loading} onClick={simulateSettlement}>{loading ? "Confirming each stage…" : "Simulate payment received"}</button>
              </>
            ) : (
              <div className="settlement-complete">
                <div className="settlement-success"><span>✓</span><div><p className="eyebrow">Contribution complete</p><h3>Every stage has been confirmed.</h3></div></div>
                <ol className="settlement-steps">
                  {settlement.steps.map((item) => <li key={item.key}><span>✓</span><div><b>{item.label}</b><small>{item.detail}</small></div></li>)}
                </ol>
                <section className="giwa-proof-card" aria-live="polite">
                  <div className="giwa-proof-heading">
                    <div><p className="eyebrow">Optional public proof</p><h4>GIWA Sepolia testnet record</h4></div>
                    <span className={giwaState === "confirmed" ? "giwa-status confirmed" : "giwa-status"}>{giwaState === "confirmed" ? "Confirmed" : "Testnet"}</span>
                  </div>
                  <p>Record a tamper-evident receipt without exposing your name, bank details, or payment reference. The testnet entry contains hashed member and circle IDs, the round, currency, and amount.</p>
                  {giwaRecord ? (
                    <div className="giwa-receipt">
                      <div><span>Network</span><b>{giwaRecord.network} · {giwaRecord.chainId}</b></div>
                      <div><span>Block</span><b>#{giwaRecord.blockNumber}</b></div>
                      <a href={giwaRecord.explorerUrl} target="_blank" rel="noreferrer">View confirmed transaction ↗</a>
                      <small>Testnet tokens have no monetary value.</small>
                    </div>
                  ) : (
                    <>
                      {giwaMessage ? <p className="giwa-message" role="status">{giwaMessage}</p> : null}
                      {giwaState === "not_configured" ? <small className="giwa-help">The contract address and funded testnet writer still need to be added to this environment.</small> : null}
                      {giwaState === "unfunded" ? <small className="giwa-help">Fund the writer with GIWA Sepolia test ETH, then try again.</small> : null}
                      <button className="button button-secondary full-button" type="button" disabled={giwaState === "submitting" || giwaState === "not_configured"} onClick={recordOnGiwa}>
                        {giwaState === "submitting" ? "Recording on GIWA…" : giwaState === "not_configured" ? "GIWA deployment pending" : "Record on GIWA testnet"}
                      </button>
                    </>
                  )}
                </section>
                <details className="technical-details"><summary>View sandbox settlement reference</summary><code>{settlement.simulatedTransactionHash}</code><p>This is an internal demonstration reference, not the GIWA transaction hash.</p></details>
              </div>
            )}
            <Link className="button button-secondary full-button" href={`/circles/${circle.id}`}>Return to circle</Link>
          </>
        ) : null}
      </section>

      <aside className="deposit-summary">
        <p className="eyebrow">Contribution summary</p>
        <h3>{circle.name}</h3>
        <div className="summary-pot"><span>This round</span><strong>£{circle.contribution}</strong></div>
        <dl><div><dt>Round</dt><dd>{circle.currentRound} of {circle.members.length}</dd></div><div><dt>Due</dt><dd>{new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(circle.nextDueDate))}</dd></div><div><dt>Recipient</dt><dd>{circle.members.find((member) => member.payoutPosition === circle.currentRound)?.name ?? "To be confirmed"}</dd></div><div><dt>Group pot</dt><dd>£{circle.contribution * circle.members.length}</dd></div></dl>
        <hr />
        <p className="summary-fine-print">Your money is converted into the circle&apos;s settlement asset by a regulated provider. Prices and fees must be disclosed before confirmation.</p>
      </aside>
    </div>
  );
}
