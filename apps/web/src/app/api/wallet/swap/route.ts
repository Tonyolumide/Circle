import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { supportedCurrencies, type SupportedCurrency } from "@/lib/currency";
import { swapSandboxWalletFunds } from "@/lib/sandbox-store";

export async function POST(request: Request) {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const body = (await request.json()) as Record<string, unknown>;
  const amount = typeof body.amount === "number" ? body.amount : 0;
  const from = typeof body.from === "string" && supportedCurrencies.includes(body.from as SupportedCurrency)
    ? body.from as SupportedCurrency
    : undefined;
  const to = typeof body.to === "string" && supportedCurrencies.includes(body.to as SupportedCurrency)
    ? body.to as SupportedCurrency
    : undefined;

  if (!from || !to || from === to || !Number.isFinite(amount) || amount < 0.01 || amount > 10_000_000) {
    return NextResponse.json({ error: "Choose two different currencies and enter a valid amount." }, { status: 400 });
  }

  const result = swapSandboxWalletFunds({ accountId: account.id, amount, from, to });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result, sandbox: true }, { status: 201, headers: { "cache-control": "no-store" } });
}
