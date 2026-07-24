import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { getPaymentProvider } from "@/lib/payments/provider";
import { parseQuoteRequest } from "@/lib/payments/validation";
import { getSandboxCircle, roleForAccount } from "@/lib/sandbox-store";

export async function POST(request: Request) {
  try {
    const account = await getDemoAccount();
    if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    const input = parseQuoteRequest(await request.json());
    const circle = getSandboxCircle(input.circleId);
    if (!circle || !roleForAccount(circle, account.id)) return NextResponse.json({ error: "You are not a member of this circle" }, { status: 403 });
    if (circle.mode !== "protected") return NextResponse.json({ error: "Tracker circles record off-platform payments and cannot create payment sessions" }, { status: 409 });
    if (circle.members.length < circle.targetMembers) return NextResponse.json({ error: "Contributions begin after every place in the circle is filled" }, { status: 409 });
    if (input.amount !== circle.contribution || input.currency !== circle.currency) return NextResponse.json({ error: "The amount must match the accepted circle rules" }, { status: 409 });
    const provider = await getPaymentProvider();
    const quote = await provider.createQuote(input);
    return NextResponse.json(quote, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create quote";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
