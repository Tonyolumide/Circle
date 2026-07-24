"use client";

import { giwaSepolia } from "@/lib/chain/giwa";
import { useWallet } from "@/lib/chain/use-wallet";

function shortenAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function WalletConnectButton() {
  const {
    address,
    connect,
    disconnect,
    error,
    hasProvider,
    isConnecting,
    isOnGiwa,
    switchToGiwa,
  } = useWallet();

  if (address && !isOnGiwa) {
    return (
      <div className="wallet-connect">
        <button className="wallet-button wallet-button-warn" type="button" onClick={() => void switchToGiwa()}>
          Switch to {giwaSepolia.name}
        </button>
        <button className="wallet-disconnect-button" type="button" onClick={() => void disconnect()} aria-label="Disconnect wallet">×</button>
        {error ? <span className="wallet-button-error" role="alert">{error}</span> : null}
      </div>
    );
  }

  if (address) {
    return (
      <div className="wallet-connect">
        <span className="wallet-button wallet-button-connected" title={address}>
          <i className="wallet-dot" aria-hidden="true" />
          {shortenAddress(address)}
        </span>
        <button className="wallet-disconnect-button" type="button" onClick={() => void disconnect()} aria-label="Disconnect wallet" title="Disconnect wallet">×</button>
      </div>
    );
  }

  return (
    <div className="wallet-connect">
      <button
        className="wallet-button"
        type="button"
        onClick={() => void connect()}
        disabled={isConnecting || !hasProvider}
        title={hasProvider ? undefined : "Install a compatible browser wallet to connect"}
      >
        {isConnecting ? "Connecting…" : hasProvider ? "Connect wallet" : "No wallet found"}
      </button>
      {error ? <span className="wallet-button-error" role="alert">{error}</span> : null}
    </div>
  );
}
