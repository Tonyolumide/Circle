import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { queueSandboxReminders } from "@/lib/sandbox-store";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const result = queueSandboxReminders(id, account.id);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ queued: result.queued, schedule: result.schedule, sandbox: true }, { headers: { "cache-control": "no-store" } });
}
