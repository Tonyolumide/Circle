"use client";

import Link from "next/link";
import { useState } from "react";

export function JoinCircleAction({ code, circleId, alreadyJoined }: { code: string; circleId: string; alreadyJoined: boolean }) {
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

  if (joined) return <div className="join-complete"><span aria-hidden="true">✓</span><div><b>You are in this circle.</b><p>The rules and payout position are now available in your workspace.</p></div><Link className="button button-primary" href={`/circles/${circleId}`}>Open circle</Link></div>;
  return <div className="join-action">{error ? <p className="form-error" role="alert">{error}</p> : null}<button className="button button-primary full-button" type="button" disabled={loading} onClick={join}>{loading ? "Joining…" : "Accept rules and join circle"}</button><small>This sandbox records your acceptance. Production joining will require real authentication and durable consent records.</small></div>;
}
