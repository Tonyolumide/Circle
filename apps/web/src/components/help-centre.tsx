"use client";

import Link from "next/link";
import { useState } from "react";

const questions = [
  ["What is the difference between Tracker and Protected circles?", "Tracker circles organise payments your group makes outside The Circle. Protected circles use an integrated provider route, security deposits, and rule-based settlement. Tracker is free in this sandbox; protected payments remain simulated."],
  ["What do reported, confirmed, and verified mean?", "Reported means a member says they paid. Confirmed means an organiser checked an off-platform receipt. Verified is reserved for a payment provider's settlement confirmation. The statuses are deliberately different."],
  ["Can an existing group move to The Circle?", "Yes. Choose Bring an existing circle, add the current round, members, contribution rhythm, and agreed payout order. You can start in Tracker mode without changing how the group moves money."],
  ["Can a Tracker circle upgrade later?", "That is the intended production path. Every member would review the new protection terms, supported payment routes, fees, and security-deposit requirement before the change takes effect."],
  ["Do I need cryptocurrency?", "No. Choose bank transfer, card, or mobile money where available. A regulated provider handles conversion and settlement behind the scenes."],
  ["Who holds the group pot?", "No organizer can redirect it. The circle rules determine the recipient and schedule. In this sandbox, all balances and payouts are demonstration data."],
  ["What happens if someone misses a payment?", "One missed contribution can be covered by that member's security deposit. A second uncovered miss requires resolution before the circle can continue safely."],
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
