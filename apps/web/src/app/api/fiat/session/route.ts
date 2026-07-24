import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { getPaymentProvider } from "@/lib/payments/provider";
import { parseQuote } from "@/lib/payments/validation";
import { getSandboxCircle, roleForAccount } from "@/lib/sandbox-store";

export async function POST(request: Request) {
  try {
    const account = await getDemoAccount();
    if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    const quote = parseQuote(await request.json());
    const circle = getSandboxCircle(quote.circleId);
    if (!circle || !roleForAccount(circle, account.id)) return NextResponse.json({ error: "You are not a member of this circle" }, { status: 403 });
    if (circle.mode !== "protected" || quote.amount !== circle.contribution || quote.currency !== circle.currency) return NextResponse.json({ error: "The quote no longer matches this protected circle" }, { status: 409 });
    if (new Date(quote.expiresAt).getTime() < Date.now()) {
      return NextResponse.json({ error: "Quote has expired" }, { status: 409 });
    }

    const provider = await getPaymentProvider();
    const session = await provider.createSession(quote);
    return NextResponse.json(session, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create payment session";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
