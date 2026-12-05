# Submission checklist

Mapped to the Coingecko **Long Tail: Trading & Financial Markets** listing on Superteam Earn.

## Deadline

- **Analyst access form:** 12 Dec 2026: <https://tally.so/r/4arjxO>
- **Submission:** 15 Dec 2026, 23:59 UTC: <https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data>

## Required deliverables

| Requirement | Status | Where |
| --- | --- | --- |
| Live app | Done | <https://try-preflight.vercel.app> |
| Public GitHub repo | Done | <https://github.com/topmember-build/preflight> |
| 3-minute demo video | TODO | Script in `docs/DEMO.md` |
| README with setup | Done | `README.md` → *Run locally* |
| `.env.example` | Done | `.env.example` |
| "How CoinGecko API is used" | Done | `README.md` → *How the CoinGecko API is used* |
| "How Solana is used" | Done | `README.md` → *How Solana is used* |
| Screenshots / GIFs | Done | `docs/screenshot-*.png` |
| Attribution | Done | `README.md` → *Attribution* |
| No committed keys | Done | `.gitignore` ignores `.env*`, keeps `.env.example` |

## Judging criteria → evidence

| Criterion | Evidence |
| --- | --- |
| Unique idea | Exit risk and max safe exit size, not another chart or swap UI. |
| CoinGecko is core | Every verdict input comes from the Onchain API: per-side pool liquidity, fees, volume, holders, authorities, OHLCV, liquidity events. |
| Solana is meaningful | Injected wallet, real SPL/Token-2022 balances over Helius, Jupiter executable quotes, Jupiter deep link. |
| User-friendly | One input, one size, one verdict; frozen snapshots work with no key. |
| Numbers are right | Constant-product model with sell-side depth, fee compounding, multi-pool split, bisection, live-quote reconciliation, 22 unit tests. |
| Risk visible | Verdict, worst window, risk flags, confidence, assumptions, math drawer. |

## Pre-submission checks

```bash
npm ci
npm test
npm run typecheck
npm run lint
npm run build
```

- [ ] `/api/health` returns `true` for `coingecko`, `helius`, `jupiter` on the deployed app
- [ ] One live token returns `CLEARED` and one returns `NO-GO`
- [ ] Wallet connect works in Phantom and Solflare
- [ ] Portfolio reads a real wallet
- [ ] Frozen snapshots still work with no keys
- [ ] Mobile layout at 390px has no horizontal scroll
- [ ] Video is under the platform size limit and shows the live app
- [ ] Repo has no `.env.local`, no keys in history (`git log -p | Select-String "api-key"`)
- [ ] README links point to the real live URL and repo

## Video outline (details in `docs/DEMO.md`)

1. 0:00 to 0:20: the problem: paper liquidity vs real exit
2. 0:20 to 0:50: NO-GO verdict, max safe exit, stress
3. 0:50 to 1:20: CLEARED on a deep pool, exit curve
4. 1:20 to 1:50: multi-pool allocation, risk flags
5. 1:50 to 2:15: math drawer, Jupiter reconciliation
6. 2:15 to 2:40: portfolio exit view
7. 2:40 to 3:00: CoinGecko + Solana stack, close
