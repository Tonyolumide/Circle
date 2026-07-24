import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { AdminSignInForm } from "@/components/admin-sign-in-form";
import { isAdminSignedIn, sandboxAdminEmail } from "@/lib/admin-session";

export const dynamic = "force-dynamic";

export default async function AdminSignInPage() {
  if (await isAdminSignedIn()) redirect("/admin");
  return <main className="auth-page"><header className="onboarding-topbar"><Brand /><span>Restricted sandbox administration</span></header><AdminSignInForm demoEmail={sandboxAdminEmail} /></main>;
}
