import { NextResponse } from "next/server";
import { getGiwaStatus } from "@/lib/chain/giwa-client";
import { getDemoAccount } from "@/lib/demo-session";

export async function GET() {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const status = await getGiwaStatus();
  return NextResponse.json({ status }, { headers: { "cache-control": "no-store" } });
}
