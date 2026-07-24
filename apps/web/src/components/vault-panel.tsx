"use client";

import { Contract, formatUnits, getAddress, parseUnits } from "ethers";
import { useCallback, useEffect, useState } from "react";
import { contracts } from "@/lib/chain/contracts";
import { explorerTransactionUrl } from "@/lib/chain/giwa";
import { useWallet } from "@/lib/chain/use-wallet";

type Step = "idle" | "approving" | "depositing" | "withdrawing";

function transactionError(caught: unknown, fallback: string) {
  if (!caught || typeof caught !== "object") return fallback;
  const error = caught as { code?: number | string; message?: string; shortMessage?: string };
  if (error.code === 4001 || error.code === "ACTION_REJECTED") {
    return "The request was declined in your wallet.";
  }
  return error.shortMessage ?? error.message ?? fallback;
}

export function VaultPanel() {
  const {
    address,
    connect,
    disconnect,
    error: walletError,
    getSigner,
    hasProvider,
    isConnecting,
    isOnGiwa,
    switchToGiwa,
  } = useWallet();
  const [decimals, setDecimals] = useState(6);
  const [symbol, setSymbol] = useState("token");
  const [balance, setBalance] = useState<bigint | null>(null);
  const [walletBalance, setWalletBalance] = useState<bigint | null>(null);
  const [amount, setAmount] = useState("");
  const [step, setStep] = useState<Step>("idle");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [transactionHash, setTransactionHash] = useState("");

  const configured = Boolean(contracts.vaultAddress);

  const connectedContracts = useCallback(async () => {
    const signer = await getSigner();
    const vault = new Contract(contracts.vaultAddress, contracts.vaultAbi, signer);
    const tokenAddress = getAddress(await vault.token());
    const token = new Contract(tokenAddress, contracts.erc20Abi, signer);
    return { token, vault };
  }, [getSigner]);

  const refreshBalance = useCallback(async (signal?: AbortSignal) => {
    if (!address || !configured || !isOnGiwa) {
      if (signal?.aborted) return;
      setBalance(null);
      setWalletBalance(null);
      return;
    }

    setError("");
    try {
      const { token, vault } = await connectedContracts();
      const [tokenDecimals, tokenSymbol, savedBalance, availableBalance] = await Promise.all([
        token.decimals(),
        token.symbol(),
        vault.balanceOf(address),
        token.balanceOf(address),
      ]);
      if (signal?.aborted) return;
      setDecimals(Number(tokenDecimals));
      setSymbol(tokenSymbol);
      setBalance(savedBalance);
      setWalletBalance(availableBalance);
    } catch (caught) {
      if (signal?.aborted) return;
      setError(transactionError(caught, "Could not load the vault balance."));
    }
  }, [address, configured, connectedContracts, isOnGiwa]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => refreshBalance(controller.signal));
    return () => controller.abort();
  }, [refreshBalance]);

  function requestedAmount() {
    const parsed = parseUnits(amount.trim(), decimals);
    if (parsed <= BigInt(0)) throw new Error("Enter an amount greater than zero.");
    return parsed;
  }

  async function handleDeposit() {
    if (!address) return;
    setError("");
    setNotice("");
    setTransactionHash("");

    try {
      const parsed = requestedAmount();
      const { token, vault } = await connectedContracts();
      const currentAllowance: bigint = await token.allowance(address, contracts.vaultAddress);

      if (currentAllowance < parsed) {
        setStep("approving");
        const approval = await token.approve(contracts.vaultAddress, parsed);
        setTransactionHash(approval.hash);
        await approval.wait(1);
      }

      setStep("depositing");
      const deposit = await vault.deposit(parsed);
      setTransactionHash(deposit.hash);
      await deposit.wait(1);

      setNotice(`${amount} ${symbol} was added to your savings vault.`);
      setAmount("");
      await refreshBalance();
    } catch (caught) {
      setError(transactionError(caught, "The vault deposit failed."));
    } finally {
      setStep("idle");
    }
  }

  async function handleWithdraw() {
    if (!address) return;
    setError("");
    setNotice("");
    setTransactionHash("");

    try {
      const parsed = requestedAmount();
      if (balance !== null && parsed > balance) {
        throw new Error("That amount is higher than your saved vault balance.");
      }
      const { vault } = await connectedContracts();

      setStep("withdrawing");
      const withdrawal = await vault.withdraw(parsed);
      setTransactionHash(withdrawal.hash);
      await withdrawal.wait(1);

      setNotice(`${amount} ${symbol} was returned to your wallet.`);
      setAmount("");
      await refreshBalance();
    } catch (caught) {
      setError(transactionError(caught, "The vault withdrawal failed."));
    } finally {
      setStep("idle");
    }
  }

  if (!configured) {
    return (
      <section className="vault-panel vault-panel-empty" id="crypto-vault">
        <p className="eyebrow">Configuration required</p>
        <h2>The savings vault is not connected yet.</h2>
        <p>Deploy Batch 7 on GIWA Sepolia, then add the printed vault address to the web environment.</p>
        <code>NEXT_PUBLIC_GIWA_SAVINGS_VAULT_ADDRESS</code>
      </section>
    );
  }

  if (!address) {
    return (
      <section className="vault-panel vault-panel-empty" id="crypto-vault">
        <p className="eyebrow">Connect your wallet</p>
        <h2>See and manage your prepaid savings.</h2>
        <p>Connect the wallet you use for your circle. You will approve every deposit and withdrawal yourself.</p>
        <button
          className="button button-primary"
          type="button"
          disabled={!hasProvider || isConnecting}
          onClick={() => void connect()}
        >
          {isConnecting ? "Connecting…" : hasProvider ? "Connect wallet" : "No browser wallet found"}
        </button>
        {walletError ? <p className="form-error" role="alert">{walletError}</p> : null}
      </section>
    );
  }

  if (!isOnGiwa) {
    return (
      <section className="vault-panel vault-panel-empty" id="crypto-vault">
        <p className="eyebrow">Wrong network</p>
        <h2>Switch to GIWA Sepolia.</h2>
        <p>The vault exists on GIWA Sepolia testnet. Testnet tokens have no monetary value.</p>
        <button className="button button-primary" type="button" onClick={() => void switchToGiwa()}>
          Switch network
        </button>
        {walletError ? <p className="form-error" role="alert">{walletError}</p> : null}
      </section>
    );
  }

  const busy = step !== "idle";
  const savedBalance = balance === null ? "…" : formatUnits(balance, decimals);
  const availableBalance = walletBalance === null ? "…" : formatUnits(walletBalance, decimals);

  return (
    <section className="vault-panel" id="crypto-vault">
      <div className="vault-balance-grid">
        <div className="vault-balance vault-balance-primary">
          <span>Saved for upcoming contributions</span>
          <strong>{savedBalance} {symbol}</strong>
        </div>
        <div className="vault-balance">
          <span>Available in your wallet</span>
          <strong>{availableBalance} {symbol}</strong>
        </div>
      </div>

      <div className="vault-explanation">
        <p className="eyebrow">How it works</p>
        <p>When a contribution is due, the circle uses this balance first. Any remaining amount falls back to your direct wallet allowance and then your security deposit.</p>
        <small>You can withdraw funds that have not already been used by a circle at any time.</small>
      </div>

      <label className="vault-amount">
        Amount
        <span>
          <input
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            disabled={busy}
          />
          <b>{symbol}</b>
        </span>
      </label>

      <div className="vault-form-actions">
        <button className="button button-primary" type="button" disabled={busy || !amount} onClick={() => void handleDeposit()}>
          {step === "approving" ? "Approve in wallet…" : step === "depositing" ? "Saving…" : "Save to vault"}
        </button>
        <button className="button button-secondary" type="button" disabled={busy || !amount} onClick={() => void handleWithdraw()}>
          {step === "withdrawing" ? "Withdrawing…" : "Withdraw to wallet"}
        </button>
        <button className="text-button vault-refresh" type="button" disabled={busy} onClick={() => void refreshBalance()}>
          Refresh balance
        </button>
        <button className="text-button vault-disconnect" type="button" disabled={busy} onClick={() => void disconnect()}>
          Disconnect wallet
        </button>
      </div>

      {notice ? <p className="vault-notice" role="status">{notice}</p> : null}
      {transactionHash ? (
        <a className="vault-transaction" href={explorerTransactionUrl(transactionHash)} target="_blank" rel="noreferrer">
          View latest transaction on GIWA ↗
        </a>
      ) : null}
      {error ? <p className="form-error vault-error" role="alert">{error}</p> : null}
      <p className="vault-testnet-note">GIWA Sepolia testnet only · Do not deposit assets with real monetary value.</p>
    </section>
  );
}
