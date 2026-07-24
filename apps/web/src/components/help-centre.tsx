"use client";

import Link from "next/link";
import { useState } from "react";

const questions = [
  ["Are all new circles Protected?", "Yes. Every new circle and every existing group brought into the app uses wallet payments, provider verification, a one-contribution security deposit, and automatic payout rules. Tracker is no longer available when creating a circle."],
  ["What does GIWA do?", "GIWA is the shared rulebook and receipt for Protected circles. It records the agreed members, contribution amount, schedule, payout order, and missed-payment cover, then helps the pot follow those rules. GIWA is not your bank, wallet, payment provider, or matching service. In this build it is a testnet demonstration only."],
  ["What do reported, confirmed, and verified mean?", "Reported means a member says they paid. Confirmed means an organiser checked an off-platform receipt. Verified is reserved for a payment provider's settlement confirmation. The statuses are deliberately different."],
  ["Can an existing group move to The Circle?", "Yes. Choose Bring an existing circle and import the current round, members, contribution rhythm, and agreed payout order. The group becomes Protected: every member reviews the rules, sets up their wallet, and provides the security deposit before activation."],
  ["Why can I still see a Tracker circle?", "Tracker is retained only for older records created before Protected-only circles were introduced. It cannot be selected for a new circle. Legacy groups can continue viewing their records while preparing to migrate into Protected payments."],
  ["Do I need cryptocurrency?", "No. Choose bank transfer, card, or mobile money where available. Crypto funding is optional and accepts USDC stablecoin only—never BTC, ETH, or another volatile token. In this sandbox, USDC uses GIWA Sepolia and credits the US dollar wallet balance."],
  ["Can I change one wallet currency into another?", "Yes. Open Wallet, choose Swap, select a funded balance and the currency you need, then review the exchange rate, fee, and exact amount you will receive. Sandbox rates are demonstrations; a live swap would use a time-limited quote from a regulated provider."],
  ["Who holds the group pot?", "No organizer can redirect it. The circle rules determine the recipient and schedule. In this sandbox, all balances and payouts are demonstration data."],
  ["What happens if someone misses a payment?", "The member's security deposit can cover their first missed contribution. They must restore that cover; a later uncovered miss pauses the circle so the next recipient is not underpaid. Older Tracker records have no automatic protection because their payments happened outside the app."],
  ["Is there a penalty or fine for paying late?", "There is no extra fine in the current rules. The security deposit replaces the actual missed contribution; it is not an added charge. A covered miss is recorded in trust history, and a later uncovered miss pauses the circle. Any unused security deposit is returned when the circle finishes."],
  ["Is the security deposit a joining fee?", "No. Joining does not take money. After joining, you fund a refundable security deposit equal to one contribution from your wallet. It is held separately, can cover one missed contribution, and is returned at completion if unused."],
  ["Does the last person earn yield?", "The proposed incentive is a fixed 2% completion bonus based on one contribution, paid by a separate platform reward pool after the final round. It is not taken from members, it does not reduce the pot, and it must not be described as guaranteed investment yield. The current bonus is a sandbox demonstration."],
  ["What can the platform admin do?", "The admin monitors identity and risk alerts, payment-provider settlement, security deposits, complaints, operational fees, and the reward budget. The admin cannot redirect a pot, change an accepted payout order, manufacture a verified payment, or take a member's security deposit as revenue."],
  ["Can I leave after receiving my payout?", "No. Every member commits to all rounds. The deposit and payment record discourage someone from taking an early payout and disappearing."],
  ["Where are my bank details stored?", "The intended production payment provider handles bank information. The Circle stores settlement references and statuses, not your bank login credentials."],
  ["Is this earning interest?", "No. The core circle gives members disciplined saving and scheduled access to a lump sum. It is not an interest-bearing savings account."],
] as const;

export function HelpCentre() {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const matches = normalizedQuery
    ? questions.filter(([question, answer]) => `${question} ${answer}`.toLowerCase().includes(normalizedQuery))
    : questions;

  return (
    <>
      <div className="help-search"><label htmlFor="help-search">What do you need help with?</label><input id="help-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search contributions, payouts, security…" /></div>
      <section className="faq-list">
        {matches.length ? matches.map(([question, answer]) => <details key={question}><summary>{question}<span>＋</span></summary><p>{answer}</p></details>) : <div className="no-help-results"><b>No matching answer yet.</b><p>Try a shorter phrase or contact support for help.</p></div>}
      </section>
      <aside className="support-card"><div><p className="eyebrow">Still unsure?</p><h2>Talk to a person before proceeding.</h2><p>Money products should never leave you guessing. Production support will include payment tracing and dispute escalation.</p></div><Link className="button button-primary" href="mailto:support@example.com">Contact support</Link></aside>
    </>
  );
}
