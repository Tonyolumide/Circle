import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { supportedCurrencies, type SupportedCurrency } from "@/lib/currency";
import { sendSandboxWalletFunds } from "@/lib/sandbox-store";

const sendMethods = ["bank_account", "mobile_money", "crypto_address"] as const;
type SendMethod = (typeof sendMethods)[number];

export async function POST(request: Request) {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = (await request.json()) as Record<string, unknown>;
  const amount = typeof body.amount === "number" ? body.amount : 0;
  const currency = typeof body.currency === "string" && supportedCurrencies.includes(body.currency as SupportedCurrency)
    ? body.currency as SupportedCurrency
    : undefined;
  const method = typeof body.method === "string" && sendMethods.includes(body.method as SendMethod)
    ? body.method as SendMethod
    : undefined;
  const destination = typeof body.destination === "string" ? body.destination.trim() : "";

  if (!currency || !method || !Number.isFinite(amount) || amount < 1 || amount > 100_000 || destination.length < 4 || destination.length > 120) {
    return NextResponse.json({ error: "Enter a valid amount, destination, and send-out method." }, { status: 400 });
  }

  const result = sendSandboxWalletFunds({ accountId: account.id, amount, currency, method, destination });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result, currency, method, sandbox: true }, { status: 201, headers: { "cache-control": "no-store" } });
}
