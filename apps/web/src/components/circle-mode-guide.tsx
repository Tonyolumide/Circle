import type { CircleMode, ProtectionPolicy } from "@/lib/sandbox-store";
import { formatMoney, type SupportedCurrency } from "@/lib/currency";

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
      ["If a payment is missed", "The member's position-sensitive deposit covers eligible missed contributions"],
      ["Automatic safeguard", "A later uncovered miss pauses the circle"],
      ["Best for", "Goal-matched members who may not know each other"],
    ],
  },
} as const;

export function CircleModeGuide({ mode, policy, currency = "GBP", compact = false }: { mode: CircleMode; policy?: ProtectionPolicy; currency?: SupportedCurrency; compact?: boolean }) {
  const selected = modes[mode];
  const protectionLabel = policy?.label ?? "Member Protected";

  return (
    <section className={`circle-mode-guide ${compact ? "compact" : ""}`} aria-label="How this circle works">
      <div className="mode-guide-heading">
        <div><p className="eyebrow">Know before you join</p><h2>{selected.name}: what it means</h2></div>
        <span className={`mode-badge ${mode}`}>{mode === "tracker" ? "Legacy · money stays outside" : protectionLabel}</span>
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
            policy?.payoutGuaranteed ? (
              <p>A named sandbox reserve covers eligible shortfalls up to {formatMoney(policy.coverageLimit, currency)}. Claims reduce the reserved cover and create a recovery case for the member who missed payment. This is simulated protection and is not a real financial guarantee.</p>
            ) : (
              <p>Deposits follow payout risk: the earliest 20% of positions provide three contributions, the middle positions provide two, and the final 20% provide one. The deposit covers that member&apos;s eligible missed payments—not an extra fine—and any unused balance is returned. An uncovered miss pauses the circle so the scheduled recipient is not underpaid. There is no external guarantor and the payout is not guaranteed.</p>
            )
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
