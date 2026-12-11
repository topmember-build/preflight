"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Loader2,
  Search,
  Wallet,
  X,
} from "lucide-react";
import type { PreflightResult, SearchResult } from "@/lib/types";
import { DEMO_TOKENS } from "@/lib/fixtures";
import {
  formatNumber,
  formatPct,
  formatPrice,
  formatUsd,
  shortAddress,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { PreflightResultView } from "./result";
import { PortfolioView } from "./portfolio";
import { useSolanaWallet } from "./use-wallet";

type Tab = "preflight" | "portfolio";
type Target = { kind: "demo"; value: "deep" | "thin" } | { kind: "mint"; value: string };

const QUICK_SIZES = [1_000, 10_000, 50_000, 250_000];
const PARTICIPATION = [0.01, 0.02, 0.05, 0.1, 0.2];

const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function PreflightApp({ live = false }: { live?: boolean }) {
  const wallet = useSolanaWallet();

  const [tab, setTab] = useState<Tab>("preflight");
  const [target, setTarget] = useState<Target | null>(
    live ? { kind: "mint", value: DEMO_TOKENS.deep.mint } : { kind: "demo", value: "deep" },
  );
  const [sizeText, setSizeText] = useState("20000");
  const [participation, setParticipation] = useState(0.05);
  const [result, setResult] = useState<PreflightResult | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [autoDemoWallet, setAutoDemoWallet] = useState(false);
  const [portfolioAddress, setPortfolioAddress] = useState<string | null>(null);

  const [query, setQuery] = useState(
    live ? `${DEMO_TOKENS.deep.symbol} · ${shortAddress(DEMO_TOKENS.deep.mint, 5)}` : "",
  );
  const [searchEnabled, setSearchEnabled] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const size = Math.round(Number(sizeText));
  const sizeValid = Number.isFinite(size) && size >= 1 && size <= 50_000_000;

  /* deep-linkable state: ?demo=deep|thin&size=20000&tab=portfolio */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    if (tabParam === "portfolio") {
      setTab("portfolio");
      if (params.get("demo")) setAutoDemoWallet(true);
    }

    const addressParam = params.get("address");
    if (addressParam && MINT_RE.test(addressParam)) {
      setPortfolioAddress(addressParam);
      setTab("portfolio");
    }

    const sizeParam = Number(params.get("size"));
    if (Number.isFinite(sizeParam) && sizeParam >= 1) setSizeText(String(Math.round(sizeParam)));

    const participationParam = Number(params.get("participation"));
    if (Number.isFinite(participationParam) && participationParam >= 0.01 && participationParam <= 0.5) {
      setParticipation(participationParam);
    }

    const demoParam = params.get("demo");
    if (demoParam === "deep" || demoParam === "thin") {
      const meta = demoParam === "deep" ? DEMO_TOKENS.deep : DEMO_TOKENS.thin;
      setTarget({ kind: "demo", value: demoParam });
      setQuery(`${meta.symbol} · ${shortAddress(meta.mint, 5)}`);
      return;
    }

    const mintParam = params.get("mint");
    if (mintParam && MINT_RE.test(mintParam)) {
      setTarget({ kind: "mint", value: mintParam });
      setQuery(shortAddress(mintParam, 6));
    }
  }, []);

  useEffect(() => {
    if (!target) return;
    const params = new URLSearchParams();
    if (tab === "portfolio") params.set("tab", "portfolio");
    if (target.kind === "demo") params.set("demo", target.value);
    else params.set("mint", target.value);
    if (tab === "portfolio" && portfolioAddress) params.set("address", portfolioAddress);
    params.set("size", String(size));
    if (participation !== 0.05) params.set("participation", String(participation));
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  }, [target, size, tab, participation, portfolioAddress]);

  /* preflight fetch, debounced on target / size / participation */
  useEffect(() => {
    if (!target || !sizeValid) return;
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        setStatus("loading");
        setError(null);
        try {
          const params =
            target.kind === "demo"
              ? `demo=${target.value}`
              : `mint=${encodeURIComponent(target.value)}`;
          const response = await fetch(
            `/api/preflight?${params}&size=${size}&participation=${participation}`,
            { signal: controller.signal, cache: "no-store" },
          );
          const body = (await response.json()) as PreflightResult | { error?: string };
          if (!response.ok) {
            throw new Error(("error" in body && body.error) || "Preflight failed.");
          }
          setResult(body as PreflightResult);
          setStatus("ready");
        } catch (err) {
          if ((err as Error).name === "AbortError") return;
          setResult(null);
          setError(err instanceof Error ? err.message : "Preflight failed.");
          setStatus("error");
        }
      },
      status === "idle" ? 0 : 380,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // status intentionally excluded: it would re-run the fetch on every state change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, size, sizeValid, participation]);

  /* search */
  useEffect(() => {
    if (!searchEnabled) return;
    const q = query.trim();
    if (q.length < 2 || MINT_RE.test(q)) {
      setSearchResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        const body = (await response.json()) as { results?: SearchResult[] };
        setSearchResults(body.results ?? []);
        setOpen(true);
      } catch {
        /* ignore */
      } finally {
        setSearching(false);
      }
    }, 320);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchEnabled]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const runMint = useCallback((mint: string, display: string) => {
    setTarget({ kind: "mint", value: mint });
    setQuery(display);
    setSearchEnabled(false);
    setOpen(false);
  }, []);

  const runDemo = useCallback((kind: "deep" | "thin") => {
    const meta = kind === "deep" ? DEMO_TOKENS.deep : DEMO_TOKENS.thin;
    setTarget({ kind: "demo", value: kind });
    setQuery(`${meta.symbol} · ${shortAddress(meta.mint, 5)}`);
    setSearchEnabled(false);
    setOpen(false);
  }, []);

  const submitSearch = useCallback(() => {
    const q = query.trim();
    if (MINT_RE.test(q)) {
      runMint(q, shortAddress(q, 6));
      return;
    }
    if (searchResults.length > 0) {
      const first = searchResults[0];
      runMint(first.address, `${first.symbol} · ${shortAddress(first.address, 5)}`);
      return;
    }
    const demo = /fartcoin/i.test(q) ? "deep" : /wojak/i.test(q) ? "thin" : null;
    if (demo) runDemo(demo);
  }, [query, searchResults, runMint, runDemo]);

  const inspect = useCallback(
    (mint: string) => {
      setTab("preflight");
      if (mint === DEMO_TOKENS.deep.mint) runDemo("deep");
      else if (mint === DEMO_TOKENS.thin.mint) runDemo("thin");
      else runMint(mint, shortAddress(mint, 6));
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [runDemo, runMint],
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-ink/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-[1220px] items-center gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setTab("preflight")}
            className="flex shrink-0 items-center gap-2.5"
            aria-label="Preflight home"
          >
            <Logo />
            <span className="text-[13px] font-semibold tracking-[0.24em] text-white">
              PREFLIGHT
            </span>
          </button>
          <span className="hidden h-4 w-px bg-line sm:block" />
          <span className="hidden text-[10px] uppercase tracking-[0.18em] text-muted sm:block">
            Solana exit risk
          </span>

          <div className="ml-auto flex items-center gap-3">
            <nav className="flex items-center gap-4">
              {(
                [
                  ["preflight", "Preflight"],
                  ["portfolio", "Portfolio"],
                ] as const
              ).map(([key, text]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={cn(
                    "relative h-16 text-[11.5px] tracking-wide transition-colors",
                    tab === key ? "text-white" : "text-muted hover:text-white/80",
                  )}
                >
                  {text}
                  <span
                    className={cn(
                      "absolute inset-x-0 bottom-0 h-px transition-colors",
                      tab === key ? "bg-lime" : "bg-transparent",
                    )}
                  />
                </button>
              ))}
            </nav>
            <span className="hidden h-4 w-px bg-line sm:block" />
            <WalletButton wallet={wallet} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1220px] flex-1 px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        <div className="mb-7 flex flex-col gap-5 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-3 flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-lime" />
              <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-muted">
                {tab === "preflight" ? "Exit clearance" : "Wallet clearance"}
              </span>
              <span className="h-px w-10 bg-line" />
            </div>
            <h1 className="display text-[40px] leading-[0.94] text-white sm:text-[58px]">
              {tab === "preflight" ? (
                <>
                  Know your exit
                  <br />
                  <span className="text-white/40">before you enter.</span>
                </>
              ) : (
                <>
                  What your wallet
                  <br />
                  <span className="text-white/40">is really worth.</span>
                </>
              )}
            </h1>
            <p className="mt-4 max-w-xl text-[12.5px] leading-relaxed text-muted sm:text-[13px]">
              {tab === "preflight"
                ? "Paste a Solana mint and a position size. Preflight prices the sell against live pool depth, then returns one verdict and the largest position you can actually get out of."
                : "Read every token in a wallet, price the largest 8 against their own sell-side depth, and rank the positions by how much value is locked on the way out."}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-panel px-3 py-1.5 text-[9.5px] uppercase tracking-[0.14em] text-muted">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-go opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-go" />
            </span>
            {live ? "Live market data" : "Frozen snapshots"}
          </div>
        </div>

        {tab === "preflight" ? (
          <>
            <section className="overflow-hidden rounded-xl border border-line bg-panel">
              <div className="flex items-center justify-between border-b border-line/60 px-4 py-2.5">
                <span className="text-[9.5px] font-medium uppercase tracking-[0.18em] text-muted">
                  01 / Target and size
                </span>
                <span className="hidden text-[10px] text-muted/80 sm:block">
                  Prices refresh on change
                </span>
              </div>
              <div className="p-3.5 sm:p-4">
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_176px_auto]">
                <div ref={searchRef} className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setSearchEnabled(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        submitSearch();
                      }
                      if (event.key === "Escape") setOpen(false);
                    }}
                    placeholder="Search a token, or paste a mint address"
                    aria-label="Search a token or paste a mint address"
                    name="token-search"
                    spellCheck={false}
                    autoComplete="off"
                    className="h-12 w-full rounded-lg border border-line bg-ink/70 pl-10 pr-9 text-[13px] text-white outline-none transition-colors placeholder:text-muted/70 focus:border-lime/40"
                  />
                  {searching && (
                    <Loader2 className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-muted" />
                  )}

                  {open && searchResults.length > 0 && (
                    <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-xl border border-line bg-panel2 shadow-2xl shadow-black/60">
                      {searchResults.map((item) => (
                        <button
                          key={item.address}
                          type="button"
                          onClick={() =>
                            runMint(item.address, `${item.symbol} · ${shortAddress(item.address, 5)}`)
                          }
                          className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-white/[0.05]"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-black/30 font-mono text-[9px] text-white/60">
                            {item.symbol.slice(0, 2)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 text-[12px] text-white">
                              {item.symbol}
                              <span className="truncate text-[10.5px] text-muted">{item.name}</span>
                            </span>
                            <span className="block font-mono text-[10px] text-muted">
                              {shortAddress(item.address, 6)} · {item.dex}
                            </span>
                          </span>
                          <span className="tnum shrink-0 text-right font-mono text-[10.5px] text-white/70">
                            {formatUsd(item.reserveUsd, { compact: true })}
                            <span className="block text-[9px] text-muted">liquidity</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted">
                    $
                  </span>
                  <input
                    value={sizeText}
                    onChange={(event) => setSizeText(event.target.value.replace(/[^0-9.]/g, ""))}
                    onBlur={() => setSizeText(String(sizeValid ? size : 10_000))}
                    inputMode="decimal"
                    aria-label="Position size in USD"
                    className="tnum h-12 w-full rounded-lg border border-line bg-ink/70 pl-7 pr-3 font-mono text-[13px] text-white outline-none transition-colors focus:border-lime/40"
                  />
                </div>

                <button
                  type="button"
                  onClick={submitSearch}
                  disabled={status === "loading"}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-lime/50 bg-lime px-5 text-[12.5px] font-semibold tracking-wide text-ink transition-colors hover:bg-lime/90 disabled:opacity-60"
                >
                  {status === "loading" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="h-4 w-4" />
                  )}
                  Run preflight
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line/60 pt-3">
                <span className="text-[9.5px] uppercase tracking-[0.16em] text-muted/80">
                  Snapshots
                </span>
                <DemoChip
                  active={target?.kind === "demo" && target.value === "deep"}
                  onClick={() => runDemo("deep")}
                  label="FARTCOIN"
                  hint="deep · 4 Dec"
                />
                <DemoChip
                  active={target?.kind === "demo" && target.value === "thin"}
                  onClick={() => runDemo("thin")}
                  label="WOJAK"
                  hint="thin · 4 Dec"
                />

                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-line bg-ink/50 p-0.5">
                    {QUICK_SIZES.map((quick) => (
                      <button
                        key={quick}
                        type="button"
                        onClick={() => setSizeText(String(quick))}
                        className={cn(
                          "h-6 rounded-md px-2 font-mono text-[10px] transition-colors",
                          size === quick
                            ? "bg-lime/12 text-lime"
                            : "text-muted hover:text-white/80",
                        )}
                      >
                        {formatUsd(quick, { compact: true })}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-1.5 text-[10px] text-muted">
                    Sell at
                    <select
                      value={participation}
                      onChange={(event) => setParticipation(Number(event.target.value))}
                      className="h-7 rounded-md border border-line bg-ink/50 px-1.5 font-mono text-[10px] text-white/80 outline-none focus:border-lime/40"
                    >
                      {PARTICIPATION.map((p) => (
                        <option key={p} value={p}>
                          {formatPct(p, 0)}
                        </option>
                      ))}
                    </select>
                    of volume
                  </label>
                </div>
              </div>
              </div>
            </section>

            {error && (
              <ErrorPanel
                message={error}
                onDemo={() => runDemo("deep")}
              />
            )}

            {result && (
              <TokenStrip result={result} updating={status === "loading"} />
            )}

            {status === "idle" || (status === "loading" && !result) ? (
              <LoadingSkeleton />
            ) : result ? (
              <div className={cn("transition-opacity", status === "loading" && "opacity-70")}>
                <PreflightResultView result={result} />
              </div>
            ) : null}
          </>
        ) : (
          <PortfolioView
            wallet={wallet}
            onInspect={inspect}
            autoDemo={autoDemoWallet}
            initialAddress={portfolioAddress}
          />
        )}
      </main>

      <footer className="border-t border-line/70">
        <div className="mx-auto flex w-full max-w-[1220px] flex-col gap-2 px-4 py-6 text-[10.5px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              Market data by{" "}
              <a
                href="https://www.coingecko.com/en/api"
                target="_blank"
                rel="noreferrer"
                className="text-white/70 underline-offset-2 hover:text-lime hover:underline"
              >
                CoinGecko
              </a>
            </span>
            <span className="hidden h-3 w-px bg-line sm:block" />
            <span>
              Routes by{" "}
              <a
                href="https://jup.ag"
                target="_blank"
                rel="noreferrer"
                className="text-white/70 underline-offset-2 hover:text-lime hover:underline"
              >
                Jupiter
              </a>
            </span>
            <span className="hidden h-3 w-px bg-line sm:block" />
            <span>
              Balances by{" "}
              <a
                href="https://www.helius.dev"
                target="_blank"
                rel="noreferrer"
                className="text-white/70 underline-offset-2 hover:text-lime hover:underline"
              >
                Helius
              </a>
            </span>
          </div>
          <span>
            Estimates, not advice. Liquidity and prices move before your transaction lands.
          </span>
        </div>
      </footer>
    </div>
  );
}

function Logo() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
      <path d="M3 19V6.5L6.5 3H19" stroke="#d7fa6b" strokeWidth="1.6" strokeLinejoin="round" />
      <path
        d="M8 19v-7.5L11.5 8H19"
        stroke="#d7fa6b"
        strokeOpacity="0.45"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="15.4" cy="15.4" r="2.4" stroke="#d7fa6b" strokeWidth="1.6" />
    </svg>
  );
}

function DemoChip({
  active,
  onClick,
  label,
  hint,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[10px] transition-colors",
        active
          ? "border-lime/35 bg-lime/10 text-lime"
          : "border-line bg-white/[0.02] text-muted hover:text-white/80",
      )}
    >
      <span className="font-medium">{label}</span>
      <span className="text-muted/80">{hint}</span>
    </button>
  );
}

function walletLabel(address: string) {
  return shortAddress(address, 4);
}

function WalletButton({ wallet }: { wallet: ReturnType<typeof useSolanaWallet> }) {
  if (wallet.address) {
    return (
      <div className="flex items-center gap-0.5 rounded-lg border border-lime/25 bg-lime/[0.07] pl-2.5">
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(wallet.address!);
          }}
          title="Copy wallet address"
          className="tnum h-8 font-mono text-[11px] text-lime"
        >
          {walletLabel(wallet.address)}
        </button>
        <button
          type="button"
          onClick={() => void wallet.disconnect()}
          title="Disconnect"
          className="flex h-8 w-7 items-center justify-center text-lime/70 transition-colors hover:text-lime"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  if (!wallet.available) {
    return (
      <a
        href="https://phantom.app/download"
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white/[0.03] px-2.5 text-[11px] text-white/75 transition-colors hover:bg-white/[0.07]"
      >
        <Wallet className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Get a wallet</span>
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void wallet.connect()}
      disabled={wallet.connecting}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white/[0.03] px-2.5 text-[11px] text-white/80 transition-colors hover:bg-white/[0.07] disabled:opacity-60"
    >
      {wallet.connecting ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Wallet className="h-3.5 w-3.5" />
      )}
      Connect
    </button>
  );
}

function ErrorPanel({ message, onDemo }: { message: string; onDemo: () => void }) {
  const missingKey = message.includes("COINGECKO_API_KEY");
  return (
    <section className="mt-3 rounded-xl border border-nogo/25 bg-nogo/[0.06] p-4">
      <div className="flex items-start gap-2.5">
        <span className="mt-1 flex h-4 w-4 items-center justify-center rounded-full border border-nogo/40 font-mono text-[9px] text-nogo">
          !
        </span>
        <div className="min-w-0">
          <p className="text-[12.5px] leading-relaxed text-nogo/95">{message}</p>
          {missingKey && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              Add <code className="rounded bg-black/40 px-1 py-0.5 font-mono">COINGECKO_API_KEY</code>{" "}
              to <code className="rounded bg-black/40 px-1 py-0.5 font-mono">.env.local</code> and
              restart the dev server. Frozen snapshots need no key.
            </p>
          )}
          <button
            type="button"
            onClick={onDemo}
            className="mt-2 inline-flex items-center gap-1 text-[11px] text-white/70 underline decoration-white/25 underline-offset-4 hover:text-white"
          >
            Open the deep-pool demo
          </button>
        </div>
      </div>
    </section>
  );
}

function TokenStrip({ result, updating }: { result: PreflightResult; updating: boolean }) {
  const { token } = result;
  return (
    <section className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-panel px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-black/30 font-mono text-[9px] text-white/60">
          {token.symbol.slice(0, 2)}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-white">
            {token.name}
            {token.name.toLowerCase() !== token.symbol.toLowerCase() && (
              <span className="text-[10px] font-normal text-muted">{token.symbol}</span>
            )}
            {updating && <Loader2 className="h-3 w-3 animate-spin text-muted" />}
          </div>
          <div className="font-mono text-[9.5px] text-muted">{shortAddress(token.address, 6)}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[10px]">
        <TokenFact label="Price" value={formatPrice(token.priceUsd)} />
        <TokenFact
          label="24h volume"
          value={formatUsd(token.volume24hUsd, { compact: true })}
        />
        <TokenFact
          label="Liquidity"
          value={formatUsd(token.totalReserveUsd, { compact: true })}
        />
        {token.holderCount != null && (
          <TokenFact label="Holders" value={formatNumber(token.holderCount)} />
        )}
        {token.gtScore != null && (
          <TokenFact label="GT score" value={`${token.gtScore.toFixed(0)}/100`} />
        )}
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            result.confidence === "high"
              ? "bg-go"
              : result.confidence === "medium"
                ? "bg-caution"
                : "bg-nogo",
          )}
        />
        <span className="text-[9.5px] uppercase tracking-[0.14em] text-muted">
          {result.confidence} confidence
        </span>
      </div>
    </section>
  );
}

function TokenFact({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="text-muted/80">{label}</span>
      <span className="tnum font-mono text-white/80">{value}</span>
    </span>
  );
}

function LoadingSkeleton() {
  return (
    <div className="mt-3 space-y-3" aria-hidden>
      <div className="grid gap-3 lg:grid-cols-[1.18fr_1fr]">
        <div className="h-[360px] animate-pulse rounded-xl border border-line bg-panel" />
        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-[124px] animate-pulse rounded-xl border border-line bg-panel"
            />
          ))}
        </div>
      </div>
      <div className="h-[300px] animate-pulse rounded-xl border border-line bg-panel" />
    </div>
  );
}
