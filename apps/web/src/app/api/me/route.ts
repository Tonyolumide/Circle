import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";

export async function GET() {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  return NextResponse.json({ account, sandbox: true }, { headers: { "cache-control": "no-store" } });
}
