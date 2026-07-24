"use client";

import {
  BrowserProvider,
  Contract,
  formatUnits,
  getAddress,
  type Eip1193Provider,
} from "ethers";
import { useCallback, useEffect, useState } from "react";

const savingsCircleAbi = [
  "function token() view returns (address)",
  "function contributionAmount() view returns (uint256)",
  "function status() view returns (uint8)",
  "function fundedMemberCount() view returns (uint256)",
  "function memberCount() view returns (uint256)",
  "function currentRound() view returns (uint256)",
  "function nextRoundAt() view returns (uint256)",
  "function currentRecipient() view returns (address)",
  "function isMember(address account) view returns (bool)",
  "function securityDeposit(address account) view returns (uint256)",
  "function fundDeposit()",
  "function processRound()",
] as const;

const tokenAbi = [
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function approve(address spender, uint256 amount) returns (bool)",
] as const;

const rawCircleAddress = process.env.NEXT_PUBLIC_GIWA_SAVINGS_CIRCLE_ADDRESS?.trim();
const expectedChainId = Number(process.env.NEXT_PUBLIC_GIWA_CHAIN_ID ?? "91342");
const giwaExplorerUrl = "https://sepolia-explorer.giwa.io";

function configuredCircleAddress() {
  if (!rawCircleAddress) return undefined;
  try {
    return getAddress(rawCircleAddress);
  } catch {
    return undefined;
  }
}

const circleAddress = configuredCircleAddress();

type InjectedProvider = Eip1193Provider & {
  on?: (event: string, listener: (value: unknown) => void) => void;
  removeListener?: (event: string, listener: (value: unknown) => void) => void;
};

type CircleSnapshot = {
  tokenAddress: string;
  tokenSymbol: string;
  tokenDecimals: number;
  contributionAmount: bigint;
  memberCount: number;
  fundedMemberCount: number;
  currentRound: number;
  status: number;
  nextRoundAt: number;
  currentRecipient: string;
  isMember: boolean;
  securityDeposit: bigint;
  tokenBalance: bigint;
  allowance: bigint;
};

type WalletAction = "idle" | "connecting" | "switching" | "approving" | "funding" | "processing" | "refreshing";

const circleStatusLabels = ["Funding deposits", "Active", "Completed", "Cancelled"] as const;

function getInjectedProvider() {
  if (typeof window === "undefined") return undefined;
  return (window as typeof window & { ethereum?: InjectedProvider }).ethereum;
}

function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function transactionUrl(hash: string) {
  return `${giwaExplorerUrl}/tx/${hash}`;
}

function readableError(error: unknown) {
  if (!error || typeof error !== "object") return "The wallet transaction could not be completed.";
  const candidate = error as {
    code?: number | string;
    shortMessage?: string;
    reason?: string;
    message?: string;
  };
  if (candidate.code === 4001 || candidate.code === "ACTION_REJECTED") return "The request was declined in your wallet.";
  return candidate.shortMessage ?? candidate.reason ?? candidate.message ?? "The wallet transaction could not be completed.";
}

async function readCircleSnapshot(provider: BrowserProvider, account: string): Promise<CircleSnapshot> {
  if (!circleAddress) throw new Error("The SavingsCircle contract address is not configured.");
  const circle = new Contract(circleAddress, savingsCircleAbi, provider);
  const [
    tokenAddress,
    contributionAmount,
    status,
    fundedMemberCount,
    memberCount,
    currentRound,
    nextRoundAt,
    currentRecipient,
    isMember,
    securityDeposit,
  ] = await Promise.all([
    circle.token(),
    circle.contributionAmount(),
    circle.status(),
    circle.fundedMemberCount(),
    circle.memberCount(),
    circle.currentRound(),
    circle.nextRoundAt(),
    circle.currentRecipient(),
    circle.isMember(account),
    circle.securityDeposit(account),
  ]);
  const token = new Contract(tokenAddress, tokenAbi, provider);
  const [tokenSymbol, tokenDecimals, tokenBalance, allowance] = await Promise.all([
    token.symbol(),
    token.decimals(),
    token.balanceOf(account),
    token.allowance(account, circleAddress),
  ]);

  return {
    tokenAddress: getAddress(tokenAddress),
    tokenSymbol,
    tokenDecimals: Number(tokenDecimals),
    contributionAmount,
    memberCount: Number(memberCount),
    fundedMemberCount: Number(fundedMemberCount),
    currentRound: Number(currentRound),
    status: Number(status),
    nextRoundAt: Number(nextRoundAt),
    currentRecipient: getAddress(currentRecipient),
    isMember,
    securityDeposit,
    tokenBalance,
    allowance,
  };
}

export function WalletSavingsCircle() {
  const [walletDetected, setWalletDetected] = useState<boolean | null>(null);
  const [account, setAccount] = useState("");
  const [chainId, setChainId] = useState<number | null>(null);
  const [snapshot, setSnapshot] = useState<CircleSnapshot | null>(null);
  const [action, setAction] = useState<WalletAction>("idle");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [lastTransaction, setLastTransaction] = useState<{ hash: string; label: string } | null>(null);
  const [clock, setClock] = useState(() => Date.now());

  const loadWallet = useCallback(async (requestAccess: boolean) => {
    const injected = getInjectedProvider();
    setWalletDetected(Boolean(injected));
    if (!injected) return;

    try {
      const accounts = await injected.request({ method: requestAccess ? "eth_requestAccounts" : "eth_accounts" }) as string[];
      if (!accounts.length) {
        setAccount("");
        setChainId(null);
        setSnapshot(null);
        return;
      }
      const provider = new BrowserProvider(injected);
      const network = await provider.getNetwork();
      const connectedAccount = getAddress(accounts[0]);
      setAccount(connectedAccount);
      setChainId(Number(network.chainId));
      if (Number(network.chainId) !== expectedChainId || !circleAddress) {
        setSnapshot(null);
        return;
      }
      setSnapshot(await readCircleSnapshot(provider, connectedAccount));
    } catch (caught) {
      if (requestAccess) setError(readableError(caught));
    }
  }, []);

  useEffect(() => {
    const injected = getInjectedProvider();
    const handleWalletChange = () => void loadWallet(false);
    injected?.on?.("accountsChanged", handleWalletChange);
    injected?.on?.("chainChanged", handleWalletChange);
    return () => {
      injected?.removeListener?.("accountsChanged", handleWalletChange);
      injected?.removeListener?.("chainChanged", handleWalletChange);
    };
  }, [loadWallet]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  async function connectWallet() {
    setAction("connecting");
    setError("");
    setMessage("");
    await loadWallet(true);
    setAction("idle");
  }

  async function switchToGiwa() {
    const injected = getInjectedProvider();
    if (!injected) return;
    setAction("switching");
    setError("");
    const chainHex = `0x${expectedChainId.toString(16)}`;
    try {
      await injected.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chainHex }] });
    } catch (caught) {
      const code = caught && typeof caught === "object" ? (caught as { code?: number }).code : undefined;
      if (code !== 4902) {
        setError(readableError(caught));
        setAction("idle");
        return;
      }
      try {
        await injected.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: chainHex,
            chainName: "GIWA Sepolia",
            nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
            rpcUrls: ["https://sepolia-rpc.giwa.io"],
            blockExplorerUrls: [giwaExplorerUrl],
          }],
        });
      } catch (addError) {
        setError(readableError(addError));
        setAction("idle");
        return;
      }
    }
    await loadWallet(false);
    setAction("idle");
  }

  async function approveAndFund() {
    if (!account || !snapshot || !circleAddress) return;
    const injected = getInjectedProvider();
    if (!injected) return;
    setError("");
    setMessage("");
    setLastTransaction(null);

    try {
      const provider = new BrowserProvider(injected);
      const signer = await provider.getSigner(account);
      const circle = new Contract(circleAddress, savingsCircleAbi, signer);
      const token = new Contract(snapshot.tokenAddress, tokenAbi, signer);
      const fullCycleAllowance = snapshot.contributionAmount * BigInt(snapshot.memberCount + 1);

      if (snapshot.allowance < fullCycleAllowance) {
        setAction("approving");
        const approval = await token.approve(circleAddress, fullCycleAllowance);
        setLastTransaction({ hash: approval.hash, label: "Token approval submitted" });
        await approval.wait(1);
      }

      setAction("funding");
      const funding = await circle.fundDeposit();
      setLastTransaction({ hash: funding.hash, label: "Security deposit submitted" });
      await funding.wait(1);
      setMessage("Your security deposit is funded from your wallet. If this was the final member deposit, the circle is now active.");
      await loadWallet(false);
    } catch (caught) {
      setError(readableError(caught));
    } finally {
      setAction("idle");
    }
  }

  async function processRound() {
    if (!account || !snapshot || !circleAddress) return;
    const injected = getInjectedProvider();
    if (!injected) return;
    setAction("processing");
    setError("");
    setMessage("");
    setLastTransaction(null);
    try {
      const provider = new BrowserProvider(injected);
      const signer = await provider.getSigner(account);
      const circle = new Contract(circleAddress, savingsCircleAbi, signer);
      const transaction = await circle.processRound();
      setLastTransaction({ hash: transaction.hash, label: "Round transaction submitted" });
      await transaction.wait(1);
      setMessage("Round processed onchain. The fixed recipient received the full pot according to the contract payout order.");
      await loadWallet(false);
    } catch (caught) {
      setError(readableError(caught));
    } finally {
      setAction("idle");
    }
  }

  async function refreshContract() {
    setAction("refreshing");
    setError("");
    await loadWallet(false);
    setAction("idle");
  }

  const correctNetwork = chainId === expectedChainId;
  const depositFunded = Boolean(snapshot && snapshot.securityDeposit > BigInt(0));
  const circleFunding = snapshot?.status === 0;
  const roundActive = snapshot?.status === 1;
  const roundDue = Boolean(snapshot && roundActive && snapshot.nextRoundAt * 1000 <= clock);
  const formattedContribution = snapshot ? formatUnits(snapshot.contributionAmount, snapshot.tokenDecimals) : "—";
  const formattedBalance = snapshot ? formatUnits(snapshot.tokenBalance, snapshot.tokenDecimals) : "—";
  const processingAction = action !== "idle";

  let fundLabel = "Approve and fund deposit";
  if (action === "approving") fundLabel = "Confirm token approval…";
  else if (action === "funding") fundLabel = "Funding deposit…";
  else if (depositFunded) fundLabel = "Deposit already funded";
  else if (snapshot && !snapshot.isMember) fundLabel = "Wallet is not a circle member";
  else if (snapshot && !circleFunding) fundLabel = "Deposit funding is closed";

  return (
    <section className="wallet-protocol-panel" aria-labelledby="wallet-protocol-title">
      <div className="wallet-protocol-heading">
        <div>
          <p className="eyebrow">Direct contract route</p>
          <h3 id="wallet-protocol-title">Fund the real SavingsCircle</h3>
          <p>Your wallet signs every transaction. The Circle server and GIWA receipt relayer are not involved.</p>
        </div>
        <span className="wallet-route-badge">User-signed</span>
      </div>

      {!circleAddress ? (
        <div className="wallet-config-state" role="status">
          <b>{rawCircleAddress ? "SavingsCircle address is invalid" : "SavingsCircle deployment pending"}</b>
          <p>Set <code>NEXT_PUBLIC_GIWA_SAVINGS_CIRCLE_ADDRESS</code> to a deployed circle address, then restart the web app.</p>
        </div>
      ) : null}

      {circleAddress && walletDetected === false ? (
        <div className="wallet-config-state" role="status">
          <b>No browser wallet detected</b>
          <p>Install a compatible injected wallet such as MetaMask, then reload this page.</p>
        </div>
      ) : null}

      {circleAddress && !account ? (
        <button className="button button-primary full-button" type="button" disabled={processingAction || walletDetected === false} onClick={connectWallet}>
          {action === "connecting" ? "Connecting…" : "Connect wallet"}
        </button>
      ) : null}

      {circleAddress && account ? (
        <>
          <div className="wallet-connection-row">
            <div><span>Connected wallet</span><b className="mono">{shortAddress(account)}</b></div>
            <div><span>Network</span><b>{correctNetwork ? "GIWA Sepolia" : `Chain ${chainId ?? "unknown"}`}</b></div>
            <button type="button" disabled={processingAction} onClick={refreshContract}>{action === "refreshing" ? "Refreshing…" : "Refresh"}</button>
          </div>

          {!correctNetwork ? (
            <div className="wallet-network-warning">
              <p><b>Switch networks to continue.</b><br />This SavingsCircle is configured for GIWA Sepolia chain {expectedChainId}.</p>
              <button className="button button-primary" type="button" disabled={processingAction} onClick={switchToGiwa}>{action === "switching" ? "Switching…" : "Switch to GIWA Sepolia"}</button>
            </div>
          ) : null}

          {correctNetwork && snapshot ? (
            <>
              <div className="wallet-contract-grid">
                <div><span>Contract status</span><b>{circleStatusLabels[snapshot.status] ?? "Unknown"}</b></div>
                <div><span>Required deposit</span><b>{formattedContribution} {snapshot.tokenSymbol}</b></div>
                <div><span>Your token balance</span><b>{formattedBalance} {snapshot.tokenSymbol}</b></div>
                <div><span>Deposits funded</span><b>{snapshot.fundedMemberCount} of {snapshot.memberCount}</b></div>
              </div>

              <div className="wallet-action-stack">
                <article className="wallet-action-card">
                  <span className="wallet-action-number">1</span>
                  <div>
                    <h4>Approve and lock your security deposit</h4>
                    <p>The approval is capped to the deposit plus one contribution for every round in this fixed cycle.</p>
                    <ul>
                      <li>{snapshot.isMember ? "Connected wallet is in the contract membership" : "Connected wallet is not in the contract membership"}</li>
                      <li>{depositFunded ? "Security deposit is already funded" : `${formattedContribution} ${snapshot.tokenSymbol} will be locked as coverage`}</li>
                    </ul>
                    <button className="button button-primary full-button" type="button" disabled={processingAction || !snapshot.isMember || depositFunded || !circleFunding} onClick={approveAndFund}>{fundLabel}</button>
                  </div>
                </article>

                <article className="wallet-action-card">
                  <span className="wallet-action-number">2</span>
                  <div>
                    <h4>Process the due round</h4>
                    <p>Anyone can submit this transaction. The contract—not the caller—selects the recipient and pulls each member&apos;s fixed contribution.</p>
                    <ul>
                      <li>Round {snapshot.currentRound + 1} of {snapshot.memberCount}</li>
                      <li>{roundActive ? (roundDue ? "The round is due now" : `Due ${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(snapshot.nextRoundAt * 1000))}`) : `Circle is ${circleStatusLabels[snapshot.status]?.toLowerCase() ?? "not active"}`}</li>
                      {roundActive ? <li>Recipient <code>{shortAddress(snapshot.currentRecipient)}</code></li> : null}
                    </ul>
                    <button className="button button-secondary full-button" type="button" disabled={processingAction || !roundDue} onClick={processRound}>{action === "processing" ? "Processing round…" : roundDue ? "Process round" : "Round not ready"}</button>
                  </div>
                </article>
              </div>

              <div className="wallet-contract-links">
                <a href={`${giwaExplorerUrl}/address/${circleAddress}`} target="_blank" rel="noreferrer">SavingsCircle contract ↗</a>
                <a href={`${giwaExplorerUrl}/address/${snapshot.tokenAddress}`} target="_blank" rel="noreferrer">{snapshot.tokenSymbol} token ↗</a>
              </div>
            </>
          ) : null}
        </>
      ) : null}

      {lastTransaction ? <p className="wallet-transaction" role="status"><b>{lastTransaction.label}.</b> <a href={transactionUrl(lastTransaction.hash)} target="_blank" rel="noreferrer">View transaction ↗</a></p> : null}
      {message ? <p className="wallet-success" role="status">{message}</p> : null}
      {error ? <p className="form-error wallet-error" role="alert">{error}</p> : null}
      <p className="wallet-boundary-note">Direct wallet activity is read from the contract. It does not yet update the fiat sandbox&apos;s provider-verification column.</p>
    </section>
  );
}
