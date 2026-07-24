import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { getSandboxCircle, getSandboxStore, roleForAccount, settleSandboxContribution } from "@/lib/sandbox-store";

export async function GET() {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const records = [...getSandboxStore().settlements.values()].filter((record) => record.accountId === account.id);
  return NextResponse.json({ records }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = (await request.json()) as Record<string, unknown>;
  const paymentSessionId = typeof body.paymentSessionId === "string" ? body.paymentSessionId : "";
  const providerEventId = typeof body.providerEventId === "string" ? body.providerEventId : "";
  const circleId = typeof body.circleId === "string" ? body.circleId : "";
  const amount = typeof body.amount === "number" ? body.amount : 0;

  if (!paymentSessionId || !providerEventId || !circleId || amount < 1 || amount > 10_000_000) {
    return NextResponse.json({ error: "Invalid settlement request" }, { status: 400 });
  }

  const circle = getSandboxCircle(circleId);
  if (!circle || !roleForAccount(circle, account.id)) return NextResponse.json({ error: "You are not a member of this circle" }, { status: 403 });
  if (circle.mode !== "protected") return NextResponse.json({ error: "Tracker circles cannot create verified settlement records" }, { status: 409 });
  if (amount !== circle.contribution) return NextResponse.json({ error: "The settlement amount must match the accepted circle rules" }, { status: 409 });
  const result = settleSandboxContribution({
    paymentSessionId,
    providerEventId,
    circleId,
    accountId: account.id,
    amount,
    currency: circle.currency,
  });
  return NextResponse.json(result, { status: result.idempotentReplay ? 200 : 201, headers: { "cache-control": "no-store" } });
}
