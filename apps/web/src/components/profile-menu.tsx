"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type ProfileMenuProps = {
  email: string;
  initials: string;
  name: string;
};

export function ProfileMenu({ email, initials, name }: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function closeOnOutsideClick(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  async function signOut() {
    setSigningOut(true);
    setError("");

    try {
      const response = await fetch("/api/auth/demo/sign-out", { method: "POST" });
      if (!response.ok) throw new Error("Sign out failed");
      window.location.assign("/");
    } catch {
      setError("We could not sign you out. Please try again.");
      setSigningOut(false);
    }
  }

  return (
    <div className="profile-menu" ref={menuRef}>
      <button
        className="profile-button"
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`Open ${name}'s profile menu`}
        onClick={() => {
          setOpen((current) => !current);
          setError("");
        }}
      >
        {initials}
      </button>

      {open ? (
        <div className="profile-menu-panel" aria-label="User profile">
          <div className="profile-menu-identity">
            <span>{initials}</span>
            <div>
              <b>{name}</b>
              <small>{email}</small>
            </div>
          </div>
          <Link className="profile-menu-link" href="/settings" onClick={() => setOpen(false)}>
            Profile and settings
            <span aria-hidden="true">→</span>
          </Link>
          <Link className="profile-menu-link" href="/profile" onClick={() => setOpen(false)}>
            Savings reputation
            <span aria-hidden="true">→</span>
          </Link>
          <button
            className="profile-menu-signout"
            type="button"
            disabled={signingOut}
            onClick={() => void signOut()}
          >
            <span aria-hidden="true">↪</span>
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
          {error ? <p className="profile-menu-error" role="alert">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
