import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

function isValidSignature(body: string, suppliedSignature: string, secret: string) {
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  const supplied = Buffer.from(suppliedSignature, "utf8");
  const calculated = Buffer.from(expected, "utf8");
  return supplied.length === calculated.length && timingSafeEqual(supplied, calculated);
}

export async function POST(request: Request) {
  const secret = process.env.DEMO_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook is not configured" }, { status: 503 });

  const body = await request.text();
  const signature = request.headers.get("x-circle-demo-signature") ?? "";
  if (!isValidSignature(body, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // Batch 2 validates the provider boundary only. Batch 3 will persist the event,
  // enforce idempotency, and start settlement after checking the provider event ID.
  return NextResponse.json({ received: true });
}
