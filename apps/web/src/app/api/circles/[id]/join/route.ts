import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { joinDiscoverableCircle } from "@/lib/sandbox-store";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const result = joinDiscoverableCircle((await params).id, account.id);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result, sandbox: true }, { status: result.status, headers: { "cache-control": "no-store" } });
}
