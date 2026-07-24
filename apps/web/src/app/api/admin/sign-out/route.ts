import { NextResponse } from "next/server";
import { adminSessionCookie } from "@/lib/admin-session";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/admin/sign-in", request.url), 303);
  response.cookies.set(adminSessionCookie, "", { httpOnly: true, sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
