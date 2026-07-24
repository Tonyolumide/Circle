"use client";

import { useState, type FormEvent } from "react";

export function AdminSignInForm({ demoEmail }: { demoEmail: string }) {
  const [email, setEmail] = useState(demoEmail);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/sign-in", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not sign in");
      window.location.assign("/admin");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign in");
      setLoading(false);
    }
  }

  return (
    <section className="sign-in-card">
      <p className="eyebrow">Platform administration</p>
      <h1>Admin sign in</h1>
      <p>Monitor the sandbox and resolve operational issues. Admin access cannot redirect a circle’s pot or manufacture a verified payment.</p>
      <form onSubmit={submit}>
        <label htmlFor="admin-email">Admin email</label>
        <input id="admin-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <label htmlFor="admin-password">Password</label>
        <input id="admin-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        <button className="button button-primary" type="submit" disabled={loading}>{loading ? "Signing in…" : "Sign in as admin"}</button>
      </form>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <small>Sandbox credentials use the configured admin environment variables. The local demo password is CircleAdminDemo!.</small>
    </section>
  );
}
