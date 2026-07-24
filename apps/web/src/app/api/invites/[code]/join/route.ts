import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { joinSandboxCircle } from "@/lib/sandbox-store";

export async function POST(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const result = joinSandboxCircle(code, account.id);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 404 });
  return NextResponse.json({ circle: result.circle, member: result.member, alreadyJoined: result.alreadyJoined, sandbox: true }, { status: result.alreadyJoined ? 200 : 201, headers: { "cache-control": "no-store" } });
}
