import { NextResponse } from "next/server";
import { demoSessionCookie } from "@/lib/demo-session";
import { createSandboxAccount } from "@/lib/sandbox-store";

function clean(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export async function POST(request: Request) {
  const body = (await request.json()) as Record<string, unknown>;
  const name = clean(body.name, 80);
  const email = clean(body.email, 160);
  const phone = clean(body.phone, 40);
  const country = clean(body.country, 80);

  if (name.length < 2 || !email.includes("@") || phone.length < 7 || country.length < 2) {
    return NextResponse.json({ error: "Please complete every account detail" }, { status: 400 });
  }

  const account = createSandboxAccount({ name, email, phone, country });
  const response = NextResponse.json({ account, sandbox: true }, { status: 201 });
  response.cookies.set(demoSessionCookie, account.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://"),
  });
  return response;
}
