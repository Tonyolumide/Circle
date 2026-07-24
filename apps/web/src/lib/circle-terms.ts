import type { SandboxCircle } from "@/lib/sandbox-store";

export function cycleLength(memberCount: number, cadence: SandboxCircle["cadence"]) {
  if (cadence === "weekly") return `${memberCount} ${memberCount === 1 ? "week" : "weeks"}`;
  if (cadence === "fortnightly") {
    const weeks = memberCount * 2;
    return `${weeks} weeks`;
  }
  return `${memberCount} ${memberCount === 1 ? "month" : "months"}`;
}
