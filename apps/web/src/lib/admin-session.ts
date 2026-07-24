import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const adminSessionCookie = "circle_admin_session";
export const sandboxAdminEmail = process.env.CIRCLE_ADMIN_EMAIL ?? "admin@thecircle.demo";
const sandboxAdminPassword = process.env.CIRCLE_ADMIN_PASSWORD ?? "CircleAdminDemo!";
const sessionSecret = process.env.CIRCLE_ADMIN_SESSION_SECRET ?? "circle-local-admin-session";

function sessionToken() {
  return createHmac("sha256", sessionSecret).update(sandboxAdminEmail).digest("hex");
}

function safelyEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export function validateAdminCredentials(email: string, password: string) {
  return safelyEqual(email.trim().toLowerCase(), sandboxAdminEmail.toLowerCase()) && safelyEqual(password, sandboxAdminPassword);
}

export async function isAdminSignedIn() {
  const value = (await cookies()).get(adminSessionCookie)?.value;
  return Boolean(value && safelyEqual(value, sessionToken()));
}

export function createAdminSessionToken() {
  return sessionToken();
}
