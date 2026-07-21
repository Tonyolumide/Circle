import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { createSandboxCircle, getCirclesForAccount, type CircleMode, type SandboxCircle } from "@/lib/sandbox-store";

const modes: CircleMode[] = ["tracker", "protected"];
const cadences: SandboxCircle["cadence"][] = ["weekly", "fortnightly", "monthly"];

export async function GET() {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  return NextResponse.json({ circles: getCirclesForAccount(account.id), sandbox: true }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const account = await getDemoAccount();
  if (!account) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = (await request.json()) as Record<string, unknown>;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const tradition = typeof body.tradition === "string" ? body.tradition.trim() : "";
  const mode = typeof body.mode === "string" && modes.includes(body.mode as CircleMode) ? body.mode as CircleMode : undefined;
  const journey = body.journey === "existing" ? "existing" : body.journey === "new" ? "new" : undefined;
  const contribution = typeof body.contribution === "number" ? body.contribution : 0;
  const cadence = typeof body.cadence === "string" && cadences.includes(body.cadence as SandboxCircle["cadence"]) ? body.cadence as SandboxCircle["cadence"] : undefined;
  const currentRound = typeof body.currentRound === "number" ? Math.floor(body.currentRound) : 1;
  const members = Array.isArray(body.members) ? body.members.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean) : [];

  if (!name || name.length > 60 || !tradition || !mode || !journey || !cadence || contribution < 10 || contribution > 10_000 || members.length < 1 || members.length > 19 || currentRound < 1) {
    return NextResponse.json({ error: "Check the circle name, mode, amount, schedule, and member list." }, { status: 400 });
  }

  const circle = createSandboxCircle({ accountId: account.id, name, tradition, mode, journey, contribution, cadence, currentRound, members });
  return NextResponse.json({ circle, inviteUrl: new URL(`/join/${circle.inviteCode}`, request.url).toString(), sandbox: true }, { status: 201, headers: { "cache-control": "no-store" } });
}
