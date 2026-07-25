import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { VaultPanel } from "@/components/vault-panel";
import { WalletFundingOptions } from "@/components/wallet-funding-options";
import { getDemoAccount } from "@/lib/demo-session";
import { getCirclesForAccount } from "@/lib/sandbox-store";

export const dynamic = "force-dynamic";

export default async function WalletPage() {
  const account = await getDemoAccount();
  const circles = account
    ? getCirclesForAccount(account.id)
      .filter((circle) => circle.mode === "protected")
      .map((circle) => ({
        id: circle.id,
        name: circle.name,
        contribution: circle.contribution,
        currency: circle.currency,
        status: circle.status,
        contributionStatus: circle.members.find((member) => member.accountId === account.id)?.contributionStatus ?? "awaiting",
        securityDepositStatus: circle.members.find((member) => member.accountId === account.id)?.securityDepositStatus ?? "due",
        requiredDepositAmount: circle.members.find((member) => member.accountId === account.id)?.requiredDepositAmount ?? circle.contribution,
      }))
    : [];
  return (
    <AppShell>
      <div className="page narrow-page wallet-page">
        <PageHeader
          eyebrow="Your wallet"
          title="Add money once. Use it in your circles."
          description="See your available balance, add money using a familiar method, pay a circle, or send unused money out."
        />
        <WalletFundingOptions circles={circles} />
        <details className="wallet-advanced-tools">
          <summary><span><b>Optional USDC tools</b><small>For experienced users who want direct testnet control</small></span><i>Show</i></summary>
          <div className="wallet-advanced-heading"><p className="eyebrow">Advanced USDC vault</p><h2>Direct on-chain savings</h2><p>This separate USDC testnet vault is optional. Volatile cryptocurrencies are not accepted, and you do not need a crypto wallet to join a circle.</p></div>
          <VaultPanel />
        </details>
      </div>
    </AppShell>
  );
}
