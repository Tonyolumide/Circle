"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function InviteCodeForm() {
  const router = useRouter();
  const [code, setCode] = useState("");

  function openInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const inviteCode = code.trim();
    if (inviteCode) router.push(`/join/${encodeURIComponent(inviteCode)}`);
  }

  return (
    <form className="invite-code-form" onSubmit={openInvite}>
      <label htmlFor="invite-code">Invitation code</label>
      <div>
        <input id="invite-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="e.g. MC-2H8R5N" required />
        <button className="button button-secondary" type="submit">View invitation</button>
      </div>
    </form>
  );
}
