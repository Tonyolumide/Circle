"use client";

import { useState } from "react";

export function DemoSessionControls() {
  const [loading, setLoading] = useState(false);

  async function signOut() {
    setLoading(true);
    const response = await fetch("/api/auth/demo/sign-out", { method: "POST" });
    if (response.ok) window.location.assign("/");
    else setLoading(false);
  }

  return <button className="button button-secondary" type="button" onClick={() => void signOut()} disabled={loading}>{loading ? "Signing out…" : "Sign out and view new-user journey"}</button>;
}
