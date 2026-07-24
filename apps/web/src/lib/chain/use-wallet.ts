"use client";

import { BrowserProvider, type Eip1193Provider } from "ethers";
import { useCallback, useEffect, useState } from "react";
import { giwaSepolia } from "@/lib/chain/giwa";

type EthereumProvider = Eip1193Provider & {
  on?: (event: string, handler: (value: unknown) => void) => void;
  removeListener?: (event: string, handler: (value: unknown) => void) => void;
};

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

export type WalletState = {
  address: string | null;
  chainId: number | null;
  isConnecting: boolean;
  isOnGiwa: boolean;
  hasProvider: boolean;
  error: string;
};

const giwaChainIdHex = `0x${giwaSepolia.id.toString(16)}`;
const walletSyncEvent = "circle:wallet-sync";
const walletDisconnectedKey = "circle:wallet-disconnected";

function injectedProvider() {
  return typeof window === "undefined" ? undefined : window.ethereum;
}

function errorMessage(caught: unknown, fallback: string) {
  if (!caught || typeof caught !== "object") return fallback;
  const error = caught as { code?: number | string; message?: string; shortMessage?: string };
  if (error.code === 4001 || error.code === "ACTION_REJECTED") {
    return "The request was declined in your wallet.";
  }
  return error.shortMessage ?? error.message ?? fallback;
}

export function useWallet() {
  const [state, setState] = useState<WalletState>({
    address: null,
    chainId: null,
    isConnecting: false,
    isOnGiwa: false,
    hasProvider: false,
    error: "",
  });

  const syncWallet = useCallback(async () => {
    const ethereum = injectedProvider();
    if (!ethereum) {
      setState((current) => ({
        ...current,
        address: null,
        chainId: null,
        hasProvider: false,
        isOnGiwa: false,
      }));
      return;
    }

    try {
      const locallyDisconnected = window.localStorage.getItem(walletDisconnectedKey) === "true";
      const [accounts, chainIdHex] = await Promise.all([
        ethereum.request({ method: "eth_accounts" }) as Promise<string[]>,
        ethereum.request({ method: "eth_chainId" }) as Promise<string>,
      ]);
      const chainId = Number.parseInt(chainIdHex, 16);
      setState((current) => ({
        ...current,
        address: locallyDisconnected ? null : accounts[0] ?? null,
        chainId,
        hasProvider: true,
        isOnGiwa: chainId === giwaSepolia.id,
      }));
    } catch (caught) {
      setState((current) => ({
        ...current,
        hasProvider: true,
        error: errorMessage(caught, "Could not read the connected wallet."),
      }));
    }
  }, []);

  useEffect(() => {
    const ethereum = injectedProvider();
    void syncWallet();
    if (!ethereum) return;

    const handleProviderChange = () => void syncWallet();
    ethereum.on?.("accountsChanged", handleProviderChange);
    ethereum.on?.("chainChanged", handleProviderChange);
    window.addEventListener(walletSyncEvent, handleProviderChange);

    return () => {
      ethereum.removeListener?.("accountsChanged", handleProviderChange);
      ethereum.removeListener?.("chainChanged", handleProviderChange);
      window.removeEventListener(walletSyncEvent, handleProviderChange);
    };
  }, [syncWallet]);

  const connect = useCallback(async () => {
    const ethereum = injectedProvider();
    if (!ethereum) {
      setState((current) => ({
        ...current,
        error: "No browser wallet found. Install a compatible wallet extension to continue.",
      }));
      return;
    }

    setState((current) => ({ ...current, error: "", isConnecting: true }));
    try {
      window.localStorage.removeItem(walletDisconnectedKey);
      await ethereum.request({ method: "eth_requestAccounts" });
      await syncWallet();
      window.dispatchEvent(new Event(walletSyncEvent));
    } catch (caught) {
      setState((current) => ({
        ...current,
        error: errorMessage(caught, "Could not connect the wallet."),
      }));
    } finally {
      setState((current) => ({ ...current, isConnecting: false }));
    }
  }, [syncWallet]);

  const disconnect = useCallback(async () => {
    const ethereum = injectedProvider();
    window.localStorage.setItem(walletDisconnectedKey, "true");
    setState((current) => ({
      ...current,
      address: null,
      chainId: null,
      isOnGiwa: false,
      error: "",
    }));
    if (ethereum) {
      try {
        await ethereum.request({
          method: "wallet_revokePermissions",
          params: [{ eth_accounts: {} }],
        });
      } catch {
        // Some injected wallets do not support permission revocation.
      }
    }
    window.dispatchEvent(new Event(walletSyncEvent));
  }, []);

  const switchToGiwa = useCallback(async () => {
    const ethereum = injectedProvider();
    if (!ethereum) return;

    setState((current) => ({ ...current, error: "" }));
    try {
      await ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: giwaChainIdHex }],
      });
    } catch (caught) {
      const code = caught && typeof caught === "object"
        ? (caught as { code?: number }).code
        : undefined;
      if (code !== 4902) {
        setState((current) => ({
          ...current,
          error: errorMessage(caught, "Could not switch to GIWA Sepolia."),
        }));
        return;
      }

      try {
        await ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: giwaChainIdHex,
            chainName: giwaSepolia.name,
            nativeCurrency: giwaSepolia.nativeCurrency,
            rpcUrls: [giwaSepolia.rpcUrl],
            blockExplorerUrls: [giwaSepolia.explorerUrl],
          }],
        });
      } catch (addError) {
        setState((current) => ({
          ...current,
          error: errorMessage(addError, "Could not add GIWA Sepolia to the wallet."),
        }));
        return;
      }
    }

    await syncWallet();
    window.dispatchEvent(new Event(walletSyncEvent));
  }, [syncWallet]);

  const getSigner = useCallback(async () => {
    const ethereum = injectedProvider();
    if (!ethereum) throw new Error("No browser wallet found.");
    return new BrowserProvider(ethereum).getSigner();
  }, []);

  return { ...state, connect, disconnect, switchToGiwa, getSigner };
}
