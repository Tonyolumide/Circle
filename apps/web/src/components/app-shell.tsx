import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { ProfileMenu } from "@/components/profile-menu";
import { WalletConnectButton } from "@/components/wallet-connect-button";
import { getDemoAccount } from "@/lib/demo-session";
import { getSandboxStore } from "@/lib/sandbox-store";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const account = await getDemoAccount();
  if (!account) redirect("/");
  const initials = account.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const unreadCount = getSandboxStore().notifications.filter((notification) => notification.accountId === account.id && !notification.read).length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <Brand />
        <nav className="desktop-nav" aria-label="Main navigation">
          <Link href="/">Home</Link>
          <Link href="/circles">My circles</Link>
          <Link href="/discover">Find a circle</Link>
          <Link href="/wallet">Wallet</Link>
          <Link href="/activity">Activity</Link>
          <Link href="/help">Help</Link>
        </nav>
        <div className="account-actions">
          <WalletConnectButton />
          <Link className="notification-button" href="/notifications" aria-label={`${unreadCount} unread notifications`}><span aria-hidden="true">●</span>{unreadCount}</Link>
          <ProfileMenu email={account.email} initials={initials} name={account.name} />
        </div>
      </header>
      <main>{children}</main>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <Link href="/"><span aria-hidden="true">⌂</span>Home</Link>
        <Link href="/circles"><span aria-hidden="true">◉</span>Circles</Link>
        <Link href="/discover"><span aria-hidden="true">◎</span>Discover</Link>
        <Link href="/wallet"><span aria-hidden="true">◇</span>Wallet</Link>
        <Link href="/activity"><span aria-hidden="true">≡</span>Activity</Link>
      </nav>
    </div>
  );
}
