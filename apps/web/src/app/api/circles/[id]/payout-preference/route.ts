import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { recordPayoutPreference } from "@/lib/sandbox-store";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { id } = await params;
  const body = await request.json() as { preferredPosition?: number; reason?: string };
  const result = recordPayoutPreference({
    accountId: account.id,
    circleId: id,
    preferredPosition: Number(body.preferredPosition),
    reason: String(body.reason ?? ""),
  });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}
