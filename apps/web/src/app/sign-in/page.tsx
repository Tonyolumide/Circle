import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { DemoSignInForm } from "@/components/demo-sign-in-form";
import { getDemoAccount, safeNextPath } from "@/lib/demo-session";

export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const nextPath = safeNextPath((await searchParams).next);
  if (await getDemoAccount()) redirect(nextPath);

  return (
    <main className="auth-page">
      <header className="onboarding-topbar"><Brand /><span>Local product sandbox · No real money</span></header>
      <DemoSignInForm nextPath={nextPath} />
    </main>
  );
}
