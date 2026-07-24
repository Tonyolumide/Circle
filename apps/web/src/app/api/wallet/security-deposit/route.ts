import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { fundSandboxSecurityDeposit } from "@/lib/sandbox-store";

export async function POST(request: Request) {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = (await request.json()) as Record<string, unknown>;
  const circleId = typeof body.circleId === "string" ? body.circleId : "";
  if (!circleId) return NextResponse.json({ error: "Choose a circle" }, { status: 400 });
  const result = fundSandboxSecurityDeposit({ accountId: account.id, circleId });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result, sandbox: true }, { status: 201, headers: { "cache-control": "no-store" } });
}
