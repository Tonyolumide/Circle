import type { CircleMode } from "@/lib/sandbox-store";

const modes = {
  tracker: {
    name: "Legacy Tracker circle",
    summary: "The app organises the circle. Members move money outside the app.",
    rows: [
      ["Where money moves", "Bank, cash, or mobile money outside The Circle"],
      ["Who confirms payment", "Member reports it; organiser checks the receipt"],
      ["If a payment is missed", "Marked late, reminders sent, and the group resolves it"],
      ["Automatic deduction", "None—the app does not hold the money"],
      ["Best for", "Groups that already know each other"],
    ],
  },
  protected: {
    name: "Protected circle",
    summary: "Members pay through the wallet and settlement is checked automatically.",
    rows: [
      ["Where money moves", "Through the in-app wallet and payment provider"],
      ["Who confirms payment", "The provider marks it verified after settlement"],
      ["If a payment is missed", "One security deposit can cover one missed contribution"],
      ["Automatic safeguard", "A later uncovered miss pauses the circle"],
      ["Best for", "Goal-matched members who may not know each other"],
    ],
  },
} as const;

export function CircleModeGuide({ mode, compact = false }: { mode: CircleMode; compact?: boolean }) {
  const selected = modes[mode];

  return (
    <section className={`circle-mode-guide ${compact ? "compact" : ""}`} aria-label="How this circle works">
      <div className="mode-guide-heading">
        <div><p className="eyebrow">Know before you join</p><h2>{selected.name}: what it means</h2></div>
        <span className={`mode-badge ${mode}`}>{mode === "tracker" ? "Legacy · money stays outside" : "Provider checked"}</span>
      </div>
      <p className="mode-guide-summary">{selected.summary}</p>
      <div className="mode-guide-table">
        {selected.rows.map(([label, value]) => <div key={label}><b>{label}</b><span>{value}</span></div>)}
      </div>

      <div className={`default-policy-card ${mode}`}>
        <span aria-hidden="true">{mode === "tracker" ? "!" : "✓"}</span>
        <div>
          <b>If someone does not pay</b>
          {mode === "tracker" ? (
            <p>The payment is marked late and reminders are sent. There is no automatic fine or deduction because The Circle does not hold the money. The group must resolve the payment outside the app, and confirmed payment behaviour can affect the member’s trust history.</p>
          ) : (
            <p>Before the circle starts, each member provides a security deposit equal to one contribution. It covers their first missed payment—not an extra fine. They must restore that cover. A later uncovered miss pauses the circle so the scheduled recipient is not underpaid. Any unused deposit is returned when the circle finishes.</p>
          )}
        </div>
      </div>

      <div className="giwa-role-card">
        <div className="giwa-mark" aria-hidden="true">G</div>
        <div>
          <b>GIWA is the rulebook and receipt—not your bank.</b>
          <p>For Protected circles, GIWA records the agreed members, amount, timing, payout order, and missed-payment cover. It helps ensure the pot follows those rules. It does not hold your bank details, choose your matches, or let an organiser redirect the pot.</p>
          <small>Current build: GIWA runs as a testnet demonstration. Wallet balances, deposits, and settlement are simulated and must not be treated as real financial protection yet.</small>
        </div>
      </div>
    </section>
  );
}
