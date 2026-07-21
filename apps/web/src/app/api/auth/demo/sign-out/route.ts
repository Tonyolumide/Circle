import { NextResponse } from "next/server";
import { demoSessionCookie } from "@/lib/demo-session";

export async function POST() {
  const response = NextResponse.json({ signedOut: true, sandbox: true });
  response.cookies.set(demoSessionCookie, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
