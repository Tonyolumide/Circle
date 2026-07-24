"use client";

import Link from "next/link";
import { useState } from "react";

export function JoinCircleAction({ code, circleId, alreadyJoined, requiresDeposit }: { code: string; circleId: string; alreadyJoined: boolean; requiresDeposit: boolean }) {
  const [joined, setJoined] = useState(alreadyJoined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function join() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/invites/${code}/join`, { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not join this circle");
      setJoined(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  if (joined) return <div className="join-complete"><span aria-hidden="true">✓</span><div><b>You are in this circle.</b><p>{requiresDeposit ? "Next, fund the refundable security deposit from your wallet before contributions begin." : "The rules and payout position are now available in your workspace."}</p></div><Link className="button button-primary" href={requiresDeposit ? "/wallet" : `/circles/${circleId}`}>{requiresDeposit ? "Fund security deposit" : "Open circle"}</Link></div>;
  return <div className="join-action">{error ? <p className="form-error" role="alert">{error}</p> : null}<button className="button button-primary full-button" type="button" disabled={loading} onClick={join}>{loading ? "Joining…" : requiresDeposit ? "Accept rules and join—no charge yet" : "Accept rules and join circle"}</button><small>{requiresDeposit ? "Joining does not take money. You fund the displayed refundable deposit from your wallet as the next step." : "This sandbox records your acceptance."}</small></div>;
}
