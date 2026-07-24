import { NextResponse } from "next/server";
import { demoSessionCookie } from "@/lib/demo-session";
import { findSandboxAccountByEmail } from "@/lib/sandbox-store";

export async function POST(request: Request) {
  const body = (await request.json()) as Record<string, unknown>;
  const account = typeof body.email === "string" ? findSandboxAccountByEmail(body.email) : undefined;

  if (!account) return NextResponse.json({ error: "No sandbox account matches those details." }, { status: 401 });
  const response = NextResponse.json({ account, sandbox: true });
  response.cookies.set(demoSessionCookie, account.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://"),
  });
  return response;
}
