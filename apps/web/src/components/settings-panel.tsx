"use client";

import { useState } from "react";
import { DemoSessionControls } from "@/components/demo-session-controls";
import type { SandboxAccount } from "@/lib/sandbox-store";

export function SettingsPanel({ account }: { account: SandboxAccount }) {
  const [saved, setSaved] = useState(false);
  const [alerts, setAlerts] = useState({ deadlines: true, confirmations: true, payouts: true, marketing: false });

  return (
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="Settings sections"><a href="#profile">Profile</a><a href="#payments">Payments</a><a href="#security">Security</a><a href="#alerts">Notifications</a></nav>
      <div className="settings-content">
        <section id="profile" className="settings-section"><div><p className="eyebrow">Profile</p><h2>Your personal details</h2><p>Used for account recovery and relevant payment options.</p></div><div className="settings-fields"><label>Display name<input defaultValue={account.name} /></label><label>Email<input type="email" defaultValue={account.email} /></label><label>Phone<input defaultValue={account.phone} /></label><label>Country<select defaultValue={account.country}><option>United Kingdom</option><option>Nigeria</option><option>Ghana</option><option>Kenya</option><option>United States</option></select></label></div></section>
        <section id="payments" className="settings-section"><div><p className="eyebrow">Payments</p><h2>Preferred contribution method</h2><p>No banking credentials are stored in this sandbox.</p></div><div className="saved-method"><span>£</span><div><b>Bank transfer</b><small>Recommended · no sandbox fee</small></div><em>Preferred</em></div><button className="text-button" type="button">Choose another method →</button></section>
        <section id="security" className="settings-section"><div><p className="eyebrow">Security</p><h2>Your protected account</h2><p>The live product will use provider-backed recovery and user-authorised transactions.</p></div><div className="account-detail"><span>Sandbox address</span><code>{account.protectedAccount}</code><small>Simulated only · cannot receive assets or sign transactions</small></div><div className="security-row"><span><b>Account recovery</b><small>Email and phone confirmed in sandbox</small></span><em>Ready</em></div><div className="security-row"><span><b>Identity check</b><small>Demonstration status—not production KYC</small></span><em>Demo verified</em></div><div className="sandbox-session-row"><div><b>Demo session</b><small>Leave this account to test the product as a completely new visitor.</small></div><DemoSessionControls /></div></section>
        <section id="alerts" className="settings-section"><div><p className="eyebrow">Notifications</p><h2>Choose what reaches you</h2><p>Important security alerts cannot be disabled.</p></div><div className="toggle-list">{([['deadlines','Contribution deadlines'],['confirmations','Payment confirmations'],['payouts','Payout updates'],['marketing','Product news']] as const).map(([key,label]) => <label key={key}><span><b>{label}</b><small>{key === "deadlines" ? "Seven days, two days, and on the due date" : key === "confirmations" ? "When each payment stage completes" : key === "payouts" ? "Before and after a group payout" : "Occasional feature announcements"}</small></span><input type="checkbox" checked={alerts[key]} onChange={(event) => setAlerts({ ...alerts, [key]: event.target.checked })} /></label>)}</div></section>
        <button className="button button-primary save-settings" type="button" onClick={() => { setSaved(true); window.setTimeout(() => setSaved(false), 2200); }}>{saved ? "Settings saved ✓" : "Save settings"}</button>
      </div>
    </div>
  );
}
