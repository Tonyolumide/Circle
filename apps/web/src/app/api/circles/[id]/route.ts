import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { getSandboxCircle, roleForAccount } from "@/lib/sandbox-store";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const circle = getSandboxCircle(id);
  if (!circle) return NextResponse.json({ error: "Circle not found" }, { status: 404 });
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const role = roleForAccount(circle, account.id);
  if (!role) return NextResponse.json({ error: "You are not a member of this circle" }, { status: 403 });
  return NextResponse.json({ circle, role, accountId: account.id, sandbox: true }, { headers: { "cache-control": "no-store" } });
}
