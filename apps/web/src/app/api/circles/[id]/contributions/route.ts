import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { updateTrackerContribution } from "@/lib/sandbox-store";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { id } = await params;
  const body = (await request.json()) as Record<string, unknown>;
  const memberId = typeof body.memberId === "string" ? body.memberId : "";
  const action = body.action === "report" ? "report" : body.action === "confirm" ? "confirm" : undefined;
  if (!memberId || !action) return NextResponse.json({ error: "Choose a member and a valid contribution action." }, { status: 400 });
  const result = updateTrackerContribution({ circleId: id, accountId: account.id, memberId, action });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ circle: result.circle, member: result.member, sandbox: true }, { headers: { "cache-control": "no-store" } });
}
