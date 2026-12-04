"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type SolanaPublicKey = { toString(): string };

type SolanaProvider = {
  publicKey?: SolanaPublicKey | null;
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: SolanaPublicKey }>;
  disconnect(): Promise<void>;
  on?(event: string, handler: (...args: unknown[]) => void): void;
  off?(event: string, handler: (...args: unknown[]) => void): void;
  isPhantom?: boolean;
};

type InjectedWindow = Window & {
  phantom?: { solana?: SolanaProvider };
  solflare?: SolanaProvider;
  backpack?: SolanaProvider;
};

function detectProvider(): SolanaProvider | null {
  if (typeof window === "undefined") return null;
  const w = window as InjectedWindow;
  return w.phantom?.solana ?? w.solflare ?? w.backpack ?? null;
}

export type WalletState = {
  address: string | null;
  connecting: boolean;
  available: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
};

export function useSolanaWallet(): WalletState {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [available, setAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const providerRef = useRef<SolanaProvider | null>(null);

  useEffect(() => {
    const provider = detectProvider();
    providerRef.current = provider;
    setAvailable(Boolean(provider));
    if (!provider) return;

    let cancelled = false;
    provider
      .connect({ onlyIfTrusted: true })
      .then((res) => {
        if (!cancelled) setAddress(res.publicKey.toString());
      })
      .catch(() => {
        /* not previously trusted */
      });

    const onAccountChange = (...args: unknown[]) => {
      const next = args[0] as SolanaPublicKey | null;
      setAddress(next ? next.toString() : null);
    };
    const onDisconnect = () => setAddress(null);

    provider.on?.("accountChanged", onAccountChange);
    provider.on?.("disconnect", onDisconnect);

    return () => {
      cancelled = true;
      provider.off?.("accountChanged", onAccountChange);
      provider.off?.("disconnect", onDisconnect);
    };
  }, []);

  const connect = useCallback(async () => {
    const provider = providerRef.current ?? detectProvider();
    if (!provider) {
      setError("No Solana wallet found in this browser.");
      return;
    }
    setConnecting(true);
    setError(null);
    try {
      const res = await provider.connect();
      setAddress(res.publicKey.toString());
    } catch {
      setError("Wallet connection was rejected.");
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    const provider = providerRef.current ?? detectProvider();
    try {
      await provider?.disconnect();
    } finally {
      setAddress(null);
    }
  }, []);

  return { address, connecting, available, error, connect, disconnect };
}
