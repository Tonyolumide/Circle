import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { supportedCurrencies, type SupportedCurrency } from "@/lib/currency";
import { addSandboxWalletFunds, getLedgerBalanceSummaries, getWalletBalances } from "@/lib/sandbox-store";

const fundingMethods = ["bank_transfer", "debit_card", "mobile_money", "crypto"] as const;
type FundingMethod = (typeof fundingMethods)[number];

export async function GET() {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  return NextResponse.json({
    balances: getWalletBalances(account.id),
    ledgerBalances: getLedgerBalanceSummaries(account.id),
    sandbox: true,
  }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = (await request.json()) as Record<string, unknown>;
  const amount = typeof body.amount === "number" ? body.amount : 0;
  const currency = typeof body.currency === "string" && supportedCurrencies.includes(body.currency as SupportedCurrency)
    ? body.currency as SupportedCurrency
    : undefined;
  const method = typeof body.method === "string" && fundingMethods.includes(body.method as FundingMethod)
    ? body.method as FundingMethod
    : undefined;
  const stablecoin = body.stablecoin === "USDC" ? "USDC" : undefined;
  const network = body.network === "GIWA Sepolia" ? "GIWA Sepolia" : undefined;

  if (!currency || !method || !Number.isFinite(amount) || amount < 1 || amount > 100_000) {
    return NextResponse.json({ error: "Enter an amount between 1 and 100,000 and choose a supported deposit method." }, { status: 400 });
  }
  if (method === "crypto" && (stablecoin !== "USDC" || network !== "GIWA Sepolia" || currency !== "USD")) {
    return NextResponse.json({ error: "Stablecoin deposits accept USDC on GIWA Sepolia and credit the US dollar balance only." }, { status: 400 });
  }

  return NextResponse.json({
    ...addSandboxWalletFunds({ accountId: account.id, amount, currency, method, stablecoin, network }),
    ledgerBalances: getLedgerBalanceSummaries(account.id),
    method,
    currency,
    stablecoin,
    network,
    sandbox: true,
  }, { status: 201, headers: { "cache-control": "no-store" } });
}
