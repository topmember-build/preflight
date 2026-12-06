# Submission checklist

Mapped to the CoinGecko **Long Tail: Trading & Financial Markets** listing on Superteam Earn.

## Deadline

- **Analyst access form:** 12 Dec 2026: <https://tally.so/r/4arjxO>
- **Submission:** 15 Dec 2026, 23:59 UTC: <https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data>

## Required deliverables

| Requirement | Status | Where |
| --- | --- | --- |
| Live app | Done | <https://try-preflight.vercel.app> |
| Public GitHub repo | Done | <https://github.com/topmember-build/preflight> |
| 2.5-minute demo video | Picture and sound masters done; voiceover and upload pending | `demo/out/preflight-demo.mp4`, `demo/out/preflight-demo-sound.mp4`, script in `demo/VOICEOVER.md` |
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
- [x] Picture and sound masters are 147.0 seconds, 1920x1080, 30 fps, with peaks under -5 dBFS
- [ ] Video is under the platform size limit and shows the live app
- [ ] Repo has no `.env.local`, no keys in history (`git log -p | Select-String "api-key"`)
- [ ] README links point to the real live URL and repo

## Video outline (details in `docs/DEMO.md`)

1. 0:00 to 0:12: title, then 2:14 AM: the token is up and the exit is unpriced
2. 0:12 to 0:40: NO-GO verdict, 9.8% exit, max safe $3,350, the three-tier limit
3. 0:40 to 1:00: the same $20,000 against a live deep pool, CLEARED verdict
4. 1:00 to 1:15: exit curve and the 2% target
5. 1:15 to 1:29: 8-pool allocation, routed volume sets the clock
6. 1:29 to 1:39: model inputs, Jupiter quotes, price reconciliation
7. 1:39 to 1:44: validation beat
8. 1:44 to 2:03: portfolio exit view
9. 2:03 to 2:27: stack, tagline, close
