import { cookies, headers } from "next/headers";
import {
  createSandboxAccount,
  findSandboxAccount,
  findSandboxAccountByEmail,
} from "@/lib/sandbox-store";

export const demoSessionCookie = "circle_demo_account";

export async function getDemoAccount() {
  const requestHeaders = await headers();
  const hostedEmail = requestHeaders.get("oai-authenticated-user-email")?.trim().toLowerCase();
  if (hostedEmail) {
    const existing = findSandboxAccountByEmail(hostedEmail);
    if (existing) return existing;
    const encodedName = requestHeaders.get("oai-authenticated-user-full-name");
    const hostedName = encodedName
      && requestHeaders.get("oai-authenticated-user-full-name-encoding") === "percent-encoded-utf-8"
      ? safelyDecodeName(encodedName)
      : hostedEmail.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
    return createSandboxAccount({
      name: hostedName,
      email: hostedEmail,
      phone: "Not provided",
      country: "Not provided",
    });
  }
  const accountId = (await cookies()).get(demoSessionCookie)?.value;
  const account = findSandboxAccount(accountId);
  return account?.id === "demo_mide" ? undefined : account;
}

function safelyDecodeName(value: string) {
  try {
    return decodeURIComponent(value).trim();
  } catch {
    return value.trim();
  }
}

export function safeNextPath(value?: string) {
  if (value === "/") return value;
  if (value === "/discover") return value;
  return value && /^\/join\/[A-Za-z0-9-]+$/.test(value) ? value : "/";
}
