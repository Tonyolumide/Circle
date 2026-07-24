import { NextResponse } from "next/server";
import { getDemoAccount } from "@/lib/demo-session";
import { createSandboxCircle, getCirclesForAccount, type SandboxCircle } from "@/lib/sandbox-store";
import { supportedCurrencies, type SupportedCurrency } from "@/lib/currency";
import { savingsGoals, type SavingsGoal } from "@/lib/circle-goals";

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
  const mode = "protected" as const;
  const journey = body.journey === "existing" ? "existing" : body.journey === "new" ? "new" : undefined;
  const visibility = body.visibility === "discoverable" ? "discoverable" : body.visibility === "private" ? "private" : undefined;
  const goal = typeof body.goal === "string" && savingsGoals.includes(body.goal as SavingsGoal) ? body.goal as SavingsGoal : undefined;
  const goalDescription = typeof body.goalDescription === "string" ? body.goalDescription.trim() : "";
  const targetMembers = typeof body.targetMembers === "number" ? Math.floor(body.targetMembers) : 0;
  const targetAmount = typeof body.targetAmount === "number" ? body.targetAmount : 0;
  const contribution = typeof body.contribution === "number" ? body.contribution : 0;
  const currency = typeof body.currency === "string" && supportedCurrencies.includes(body.currency as SupportedCurrency) ? body.currency as SupportedCurrency : undefined;
  const cadence = typeof body.cadence === "string" && cadences.includes(body.cadence as SandboxCircle["cadence"]) ? body.cadence as SandboxCircle["cadence"] : undefined;
  const currentRound = typeof body.currentRound === "number" ? Math.floor(body.currentRound) : 1;
  const members = Array.isArray(body.members) ? body.members.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean) : [];

  const expectedTargetAmount = Number((contribution * targetMembers).toFixed(2));
  if (!name || name.length > 60 || !tradition || !journey || !visibility || !goal || goalDescription.length > 180 || targetMembers < 2 || targetMembers > 20 || targetMembers < members.length + 1 || targetAmount !== expectedTargetAmount || !currency || !cadence || contribution < 10 || contribution > 10_000_000 || (visibility === "private" && members.length < 1) || members.length > 19 || currentRound < 1) {
    return NextResponse.json({ error: "Check the circle name, amount, schedule, and member list." }, { status: 400 });
  }

  const circle = createSandboxCircle({ accountId: account.id, name, tradition, mode, journey, visibility, goal, goalDescription, targetMembers, targetAmount, contribution, currency, cadence, currentRound, members });
  return NextResponse.json({ circle, inviteUrl: new URL(`/join/${circle.inviteCode}`, request.url).toString(), sandbox: true }, { status: 201, headers: { "cache-control": "no-store" } });
}
