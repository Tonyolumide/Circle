"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { currencyOptions, currencySymbol, formatMoney, type SupportedCurrency } from "@/lib/currency";
import { getSandboxSwapQuote } from "@/lib/wallet-fx";

type FundingMethod = "crypto" | "debit_card" | "bank_transfer" | "mobile_money";
type SendMethod = "bank_account" | "mobile_money" | "crypto_address";

type WalletCircle = {
  id: string;
  name: string;
  contribution: number;
  currency: SupportedCurrency;
  status: "forming" | "active" | "paused" | "completed";
  contributionStatus: string;
  securityDepositStatus: "due" | "funded" | "refunded" | "used";
  requiredDepositAmount: number;
};

const methods: Array<{ id: FundingMethod; icon: string; title: string; description: string }> = [
  { id: "crypto", icon: "◇", title: "USDC stablecoin", description: "Deposit USDC only. BTC, ETH, and other volatile tokens are not accepted." },
  { id: "debit_card", icon: "▣", title: "Debit card", description: "Add money using a supported payment card." },
  { id: "bank_transfer", icon: "↗", title: "Bank transfer", description: "Fund your wallet from your bank account." },
  { id: "mobile_money", icon: "▤", title: "Mobile money", description: "Use a supported mobile-money provider." },
];

const sendMethods: Array<{ id: SendMethod; title: string }> = [
  { id: "bank_account", title: "Bank account" },
  { id: "mobile_money", title: "Mobile money" },
  { id: "crypto_address", title: "Crypto address" },
];

const emptyBalances: Record<SupportedCurrency, number> = { GBP: 0, NGN: 0, USD: 0, EUR: 0 };

export function WalletFundingOptions({ circles }: { circles: WalletCircle[] }) {
  const payableCircles = useMemo(() => circles.filter((circle) => circle.status === "active" && circle.contributionStatus !== "verified"), [circles]);
  const depositCircles = useMemo(() => circles.filter((circle) => ["due", "used"].includes(circle.securityDepositStatus)), [circles]);
  const [balances, setBalances] = useState(emptyBalances);
  const [currency, setCurrency] = useState<SupportedCurrency>(payableCircles[0]?.currency ?? "GBP");
  const [method, setMethod] = useState<FundingMethod>("debit_card");
  const [amount, setAmount] = useState("");
  const [walletAction, setWalletAction] = useState<"deposit" | "send" | "swap">("deposit");
  const [sendMethod, setSendMethod] = useState<SendMethod>("bank_account");
  const [sendAmount, setSendAmount] = useState("");
  const [destination, setDestination] = useState("");
  const [swapFrom, setSwapFrom] = useState<SupportedCurrency>("USD");
  const [swapTo, setSwapTo] = useState<SupportedCurrency>("GBP");
  const [swapAmount, setSwapAmount] = useState("");
  const [balanceSlide, setBalanceSlide] = useState(0);
  const [circleId, setCircleId] = useState(payableCircles[0]?.id ?? "");
  const [loading, setLoading] = useState<"balances" | "deposit" | "send" | "swap" | "contribution" | "">("balances");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const selectedCircle = payableCircles.find((circle) => circle.id === circleId);
  const fundedCurrencies = currencyOptions.filter((option) => balances[option.code] > 0);
  const normalizedBalanceSlide = balanceSlide % Math.max(fundedCurrencies.length, 1);
  const activeFundedCurrency = fundedCurrencies[normalizedBalanceSlide];
  const numericSwapAmount = Number(swapAmount);
  const swapQuote = Number.isFinite(numericSwapAmount) && numericSwapAmount > 0 && swapFrom !== swapTo
    ? getSandboxSwapQuote(swapFrom, swapTo, numericSwapAmount)
    : null;

  useEffect(() => {
    let active = true;
    void fetch("/api/wallet", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Could not load wallet");
        if (active) setBalances(body.balances);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load wallet");
      })
      .finally(() => {
        if (active) setLoading("");
      });
    return () => { active = false; };
  }, []);

  async function deposit() {
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 1) {
      setError("Enter an amount of at least 1.");
      return;
    }
    setLoading("deposit");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/wallet", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amount: numericAmount, currency, method, stablecoin: method === "crypto" ? "USDC" : undefined, network: method === "crypto" ? "GIWA Sepolia" : undefined }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not add money");
      setBalances(body.balances);
      setAmount("");
      setNotice(`${formatMoney(numericAmount, currency, 2)} was added to your in-app wallet using ${methods.find((item) => item.id === method)?.title.toLowerCase()}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not add money");
    } finally {
      setLoading("");
    }
  }

  async function contribute() {
    if (!selectedCircle) return;
    setLoading("contribution");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/wallet/contribute", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ circleId: selectedCircle.id }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not pay the circle");
      setBalances(body.balances);
      setNotice(`${formatMoney(selectedCircle.contribution, selectedCircle.currency, 2)} was paid from your wallet to ${selectedCircle.name}.`);
      window.setTimeout(() => window.location.reload(), 900);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not pay the circle");
    } finally {
      setLoading("");
    }
  }

  async function fundSecurityDeposit(circle: WalletCircle) {
    setLoading("contribution");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/wallet/security-deposit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ circleId: circle.id }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not fund the security deposit");
      setBalances(body.balances);
      setNotice(`${formatMoney(circle.requiredDepositAmount, circle.currency, 2)} is now held separately as your position-sensitive refundable security deposit for ${circle.name}.`);
      window.setTimeout(() => window.location.reload(), 900);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not fund the security deposit");
    } finally {
      setLoading("");
    }
  }

  async function sendOut() {
    const numericAmount = Number(sendAmount);
    if (!Number.isFinite(numericAmount) || numericAmount < 1) {
      setError("Enter an amount of at least 1.");
      return;
    }
    if (destination.trim().length < 4) {
      setError("Enter the destination account, mobile number, or crypto address.");
      return;
    }
    setLoading("send");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/wallet/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amount: numericAmount, currency, method: sendMethod, destination }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not send money");
      setBalances(body.balances);
      setSendAmount("");
      setDestination("");
      setNotice(`${formatMoney(numericAmount, currency, 2)} was sent from your wallet.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not send money");
    } finally {
      setLoading("");
    }
  }

  async function swapFunds() {
    if (!swapQuote || numericSwapAmount > balances[swapFrom]) {
      setError(`Enter an amount within your ${swapFrom} balance.`);
      return;
    }
    setLoading("swap");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/wallet/swap", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amount: numericSwapAmount, from: swapFrom, to: swapTo }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not swap currencies");
      setBalances(body.balances);
      setSwapAmount("");
      setNotice(`${formatMoney(numericSwapAmount, swapFrom, 2)} was swapped to ${formatMoney(body.targetAmount, swapTo, 2)}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not swap currencies");
    } finally {
      setLoading("");
    }
  }

  return (
    <>
      <section className="wallet-funding" aria-labelledby="wallet-funding-title">
        <div className="wallet-funding-heading">
          <div>
            <p className="eyebrow">Your in-app wallet</p>
            <h2 id="wallet-funding-title">Add money, then use it in any circle</h2>
            <p>Depositing here funds your personal Circle wallet. It does not pay a circle until you choose one below.</p>
          </div>
          <span>Sandbox wallet</span>
        </div>

        <div className="wallet-available-hero">
          <div>
            <span>Available balance</span>
            {loading === "balances" ? <strong>…</strong> : fundedCurrencies.length ? (
              <div className="wallet-balance-carousel" aria-live="polite">
                <div className="wallet-balance-slide">
                  <strong>{formatMoney(balances[activeFundedCurrency.code], activeFundedCurrency.code, 2)}</strong>
                  <small>{activeFundedCurrency.label} · {activeFundedCurrency.code}</small>
                </div>
                {fundedCurrencies.length > 1 ? (
                  <div className="wallet-carousel-controls">
                    <button type="button" aria-label="Previous currency balance" onClick={() => setBalanceSlide((current) => (current - 1 + fundedCurrencies.length) % fundedCurrencies.length)}>←</button>
                    <div aria-label={`Balance ${normalizedBalanceSlide + 1} of ${fundedCurrencies.length}`}>
                      {fundedCurrencies.map((option, index) => <button className={index === normalizedBalanceSlide ? "active" : ""} type="button" aria-label={`Show ${option.label} balance`} onClick={() => setBalanceSlide(index)} key={option.code} />)}
                    </div>
                    <button type="button" aria-label="Next currency balance" onClick={() => setBalanceSlide((current) => (current + 1) % fundedCurrencies.length)}>→</button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="wallet-empty-balance">
                <strong>No funds yet</strong>
                <small>Add money to see your available balance here.</small>
              </div>
            )}
          </div>
          <div className="wallet-hero-actions">
            <button className={walletAction === "deposit" ? "active" : ""} type="button" onClick={() => setWalletAction("deposit")}><i aria-hidden="true">＋</i>Add money</button>
            <button className={walletAction === "send" ? "active" : ""} type="button" onClick={() => {
              if (balances[currency] <= 0 && fundedCurrencies[0]) setCurrency(fundedCurrencies[0].code);
              setWalletAction("send");
            }} disabled={!fundedCurrencies.length}><i aria-hidden="true">↗</i>Send out</button>
            <button className={walletAction === "swap" ? "active" : ""} type="button" onClick={() => {
              const source = fundedCurrencies[0]?.code ?? "USD";
              setSwapFrom(source);
              setSwapTo(currencyOptions.find((option) => option.code !== source)?.code ?? "GBP");
              setWalletAction("swap");
            }} disabled={!fundedCurrencies.length}><i aria-hidden="true">⇄</i>Swap</button>
          </div>
        </div>

        {walletAction !== "swap" ? (
          <>
            <p className="wallet-currency-picker-label">{walletAction === "deposit" ? "Choose a currency to add money" : "Choose a funded currency to send"}</p>
            <div className="app-wallet-balances" aria-label="Wallet balances">
              {currencyOptions.filter((option) => walletAction === "deposit" || balances[option.code] > 0).map((option) => (
                <button className={currency === option.code ? "selected" : ""} type="button" onClick={() => setCurrency(option.code)} key={option.code}>
                  <span>{option.code}</span>
                  <strong>{loading === "balances" ? "…" : formatMoney(balances[option.code], option.code, 2)}</strong>
                </button>
              ))}
            </div>
          </>
        ) : null}

        {walletAction === "deposit" ? (
          <div className="wallet-deposit-form">
            <div>
              <p className="eyebrow">1. Choose deposit method</p>
              <div className="wallet-funding-grid">
                {methods.map((option) => (
                  <button className={`wallet-funding-option ${method === option.id ? "selected" : ""}`} type="button" onClick={() => { setMethod(option.id); if (option.id === "crypto") setCurrency("USD"); }} key={option.id}>
                    <i aria-hidden="true">{option.icon}</i>
                    <span><b>{option.title}</b><small>{option.description}</small></span>
                    <strong>{method === option.id ? "Selected ✓" : "Select"}</strong>
                  </button>
                ))}
              </div>
            </div>
            <div className="wallet-deposit-amount">
              <p className="eyebrow">2. Enter amount</p>
              {method === "crypto" ? (
                <aside className="stablecoin-deposit-note">
                  <div><span>Asset</span><b>USDC</b></div>
                  <div><span>Network</span><b>GIWA Sepolia</b></div>
                  <div><span>Credited balance</span><b>US dollars ($)</b></div>
                  <p>Send only USDC on the network shown. Sending another token or using another network can cause permanent loss in a live product.</p>
                </aside>
              ) : null}
              <label>
                {method === "crypto" ? "USDC amount" : "Amount"}
                <span><input type="number" min="1" max="100000" step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" /><b>{currencySymbol(currency)}</b></span>
              </label>
              <button className="button button-primary full-button" type="button" disabled={Boolean(loading) || !amount} onClick={() => void deposit()}>
                {loading === "deposit" ? "Adding money…" : "Deposit into my wallet"}
              </button>
              <small>{method === "crypto" ? "Sandbox only: no deposit address is generated and no real USDC is transferred." : "No real charge is made in this sandbox."}</small>
            </div>
          </div>
        ) : walletAction === "send" ? (
          <div className="wallet-send-form">
            <div>
              <p className="eyebrow">Send-out method</p>
              <div className="wallet-send-methods">
                {sendMethods.map((option) => <button className={sendMethod === option.id ? "selected" : ""} type="button" onClick={() => setSendMethod(option.id)} key={option.id}>{option.title}</button>)}
              </div>
            </div>
            <label>
              {sendMethod === "bank_account" ? "Bank account details" : sendMethod === "mobile_money" ? "Mobile-money number" : "Crypto wallet address"}
              <input value={destination} onChange={(event) => setDestination(event.target.value)} placeholder={sendMethod === "bank_account" ? "Account number or IBAN" : sendMethod === "mobile_money" ? "+234…" : "0x…"} />
            </label>
            <label>
              Amount to send
              <span><input type="number" min="1" max={balances[currency]} step="0.01" inputMode="decimal" value={sendAmount} onChange={(event) => setSendAmount(event.target.value)} placeholder="0.00" /><b>{currencySymbol(currency)}</b></span>
            </label>
            <button className="button button-primary" type="button" disabled={Boolean(loading) || !sendAmount || !destination.trim()} onClick={() => void sendOut()}>
              {loading === "send" ? "Sending…" : "Review and send out"}
            </button>
            <small>Sandbox transfer only. No real funds will leave the app.</small>
          </div>
        ) : (
          <div className="wallet-swap-form">
            <div className="wallet-swap-heading">
              <p className="eyebrow">Swap currency</p>
              <h3>Move available funds into another balance</h3>
              <p>Choose what you have and what you need. Review the rate and fee before swapping.</p>
            </div>
            <div className="wallet-swap-fields">
              <label>
                From
                <select value={swapFrom} onChange={(event) => {
                  const next = event.target.value as SupportedCurrency;
                  setSwapFrom(next);
                  if (next === swapTo) setSwapTo(currencyOptions.find((option) => option.code !== next)?.code ?? "USD");
                }}>
                  {fundedCurrencies.map((option) => <option value={option.code} key={option.code}>{option.symbol} {option.label} · {formatMoney(balances[option.code], option.code, 2)} available</option>)}
                </select>
              </label>
              <button className="wallet-swap-direction" type="button" aria-label="Reverse swap currencies" disabled={balances[swapTo] <= 0} onClick={() => { setSwapFrom(swapTo); setSwapTo(swapFrom); }}>⇄</button>
              <label>
                To
                <select value={swapTo} onChange={(event) => setSwapTo(event.target.value as SupportedCurrency)}>
                  {currencyOptions.filter((option) => option.code !== swapFrom).map((option) => <option value={option.code} key={option.code}>{option.symbol} {option.label}</option>)}
                </select>
              </label>
              <label>
                Amount to swap
                <span className="wallet-swap-amount"><input type="number" min="0.01" max={balances[swapFrom]} step="0.01" inputMode="decimal" value={swapAmount} onChange={(event) => setSwapAmount(event.target.value)} placeholder="0.00" /><b>{currencySymbol(swapFrom)}</b></span>
              </label>
            </div>
            <div className="wallet-swap-review" aria-live="polite">
              {swapQuote ? (
                <>
                  <span><small>Sandbox rate</small><b>{currencySymbol(swapFrom)}1 = {currencySymbol(swapTo)}{swapQuote.rate.toLocaleString("en-GB", { maximumFractionDigits: 4 })}</b></span>
                  <span><small>Swap fee · 0.5%</small><b>{formatMoney(swapQuote.fee, swapTo, 2)}</b></span>
                  <span><small>You receive</small><strong>{formatMoney(swapQuote.targetAmount, swapTo, 2)}</strong></span>
                </>
              ) : <p>Enter an amount to see exactly what you will receive.</p>}
            </div>
            <button className="button button-primary" type="button" disabled={Boolean(loading) || !swapQuote || numericSwapAmount > balances[swapFrom]} onClick={() => void swapFunds()}>
              {loading === "swap" ? "Swapping…" : "Confirm currency swap"}
            </button>
            <small>Demonstration rate only. A live product must show a time-limited provider quote before confirmation.</small>
          </div>
        )}
      </section>

      <section className="wallet-security-deposits" aria-labelledby="security-deposit-title">
        <div>
          <p className="eyebrow">Before contributions begin</p>
          <h2 id="security-deposit-title">Refundable security deposit</h2>
          <p>This is not a fee. Earlier payout positions hold more refundable cover because they receive value sooner; later positions hold less. Unused protection is returned when the circle finishes.</p>
        </div>
        {depositCircles.length ? <div className="security-deposit-list">{depositCircles.map((circle) => (
          <article key={circle.id}>
            <div><b>{circle.name}</b><small>Position-sensitive deposit · returned if unused</small></div>
            <strong>{formatMoney(circle.requiredDepositAmount, circle.currency, 2)}</strong>
            <button className="button button-primary" type="button" disabled={Boolean(loading) || balances[circle.currency] < circle.requiredDepositAmount} onClick={() => void fundSecurityDeposit(circle)}>{balances[circle.currency] < circle.requiredDepositAmount ? "Add money first" : loading === "contribution" ? "Funding…" : "Fund deposit"}</button>
          </article>
        ))}</div> : <div className="security-deposit-complete"><span>✓</span><p><b>No security deposits due</b><small>Your current Protected-circle deposits are funded.</small></p></div>}
      </section>

      <section className="wallet-circle-payment" aria-labelledby="wallet-circle-payment-title">
        <div>
          <p className="eyebrow">Pay from wallet</p>
          <h2 id="wallet-circle-payment-title">Move money into your circle</h2>
          <p>Only circles you have joined appear here. Payment is deducted from the matching currency balance.</p>
        </div>
        {payableCircles.length ? (
          <div className="wallet-circle-payment-form">
            <label>
              Choose circle
              <select value={circleId} onChange={(event) => {
                const nextId = event.target.value;
                setCircleId(nextId);
                const nextCircle = payableCircles.find((circle) => circle.id === nextId);
                if (nextCircle) setCurrency(nextCircle.currency);
              }}>
                {payableCircles.map((circle) => <option value={circle.id} key={circle.id}>{circle.name} · {formatMoney(circle.contribution, circle.currency)}</option>)}
              </select>
            </label>
            {selectedCircle ? (
              <div className="wallet-circle-review">
                <span><small>Contribution due</small><b>{formatMoney(selectedCircle.contribution, selectedCircle.currency, 2)}</b></span>
                <span><small>Wallet balance</small><b>{formatMoney(balances[selectedCircle.currency], selectedCircle.currency, 2)}</b></span>
                <button className="button button-primary" type="button" disabled={Boolean(loading) || balances[selectedCircle.currency] < selectedCircle.contribution} onClick={() => void contribute()}>
                  {loading === "contribution" ? "Paying circle…" : "Pay circle from wallet"}
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="wallet-no-circles">
            <p>You have no unpaid protected-circle contributions yet.</p>
            <Link className="button button-secondary" href="/circles">View my circles</Link>
          </div>
        )}
        {notice ? <p className="vault-notice" role="status">{notice}</p> : null}
        {error ? <p className="form-error vault-error" role="alert">{error}</p> : null}
      </section>
    </>
  );
}
