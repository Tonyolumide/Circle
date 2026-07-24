import { NextResponse } from "next/server";
import { adminSessionCookie, createAdminSessionToken, validateAdminCredentials } from "@/lib/admin-session";

export async function POST(request: Request) {
  const body = (await request.json()) as Record<string, unknown>;
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!validateAdminCredentials(email, password)) {
    return NextResponse.json({ error: "The admin email or password is incorrect." }, { status: 401 });
  }
  const response = NextResponse.json({ role: "platform_admin", sandbox: true });
  response.cookies.set(adminSessionCookie, createAdminSessionToken(), {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 8,
    secure: (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://"),
  });
  return response;
}
