"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

export function DemoSignInForm({ nextPath }: { nextPath: string }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function signIn() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/demo/sign-in", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not sign in");
      window.location.assign(nextPath);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign in");
      setLoading(false);
    }
  }

  function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void signIn();
  }

  return (
    <section className="sign-in-card">
      <p className="eyebrow">Sandbox sign in</p>
      <h1>Continue where you left off.</h1>
      <p>Use the email from an account created during this running demo. No password or real identity check is used yet.</p>
      <form onSubmit={submitEmail}>
        <label htmlFor="sign-in-email">Email address</label>
        <input id="sign-in-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
        <button className="button button-primary" type="submit" disabled={loading}>{loading ? "Signing in…" : "Sign in to sandbox"}</button>
      </form>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <p className="sign-in-new">New here? <Link href={`/onboarding?next=${encodeURIComponent(nextPath)}`}>Create a sandbox account</Link></p>
    </section>
  );
}
