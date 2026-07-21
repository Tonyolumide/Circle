import { cookies } from "next/headers";
import { findSandboxAccount } from "@/lib/sandbox-store";

export const demoSessionCookie = "circle_demo_account";

export async function getDemoAccount() {
  const accountId = (await cookies()).get(demoSessionCookie)?.value;
  const account = findSandboxAccount(accountId);
  return account?.id === "demo_mide" ? undefined : account;
}

export function safeNextPath(value?: string) {
  if (value === "/") return value;
  return value && /^\/join\/[A-Za-z0-9-]+$/.test(value) ? value : "/";
}
