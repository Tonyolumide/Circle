"use client";

import { useEffect, useState } from "react";

function greetingFor(date: Date) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function displayTime(date: Date) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function LiveGreeting({ firstName }: { firstName: string }) {
  const [now, setNow] = useState<Date>();

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 30_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  return (
    <>
      <h1 aria-live="polite">{now ? greetingFor(now) : "Welcome"}, {firstName}.</h1>
      <p className="live-date">{now ? displayTime(now) : "Loading your local date and time…"}</p>
    </>
  );
}
