# Preflight

**Know your exit before you enter.**

Preflight is an exit-risk and position-sizing tool for long-tail Solana tokens. Paste a mint, enter the size you want to trade, and it returns one verdict, `CLEARED`, `CAUTION`, or `NO-GO`, plus the largest position you can actually get out of without paying more than 2% or waiting more than a day.

It is built for the question that most trading tools never answer: *if I buy this, who is on the other side when I sell?*

> Live app: <https://try-preflight.vercel.app>
> Demo video: `TODO: 3-minute walkthrough`
> Built for the Coingecko **Long Tail: Trading & Financial Markets** hackathon on Superteam Earn.
> Source: <https://github.com/topmember-build/preflight>

![Preflight: no-go verdict on a thin pool](docs/screenshot-no-go.png)

---

## The problem

Long-tail tokens look liquid until you try to leave. A token can show a $2M market cap and a green chart while the entire sell-side pool is $80k deep. A $20k position is then 25% of the liquidity on the other side, and the exit costs more than the trade was meant to make.

Existing tools show *price*. Preflight shows *exit*: the cost, the time, the depth, and the size that is actually safe.

## What it does

- **One verdict.** Deterministic rules, no hidden AI score. A red flag or a broken exit limit produces `NO-GO`.
- **Max safe exit.** The largest size that clears a 2% exit-cost limit and a 24-hour exit-time limit, solved by bisection over the same model.
- **Where the size goes.** Splits the sale across up to eight pools by sell-side depth and shows per-pool impact, fee, and cost.
- **Worst window.** Stress-tests depth -50%, volume -50%, and both together.
- **Live validation.** Fetches executable Jupiter quotes at four sizes and reports the median gap between the model and the route, plus a CoinGecko-vs-Jupiter price reconciliation.
- **Portfolio exit view.** Reads every SPL and Token-2022 balance from a wallet and ranks positions by value locked on exit, the difference between paper value and what you would actually receive.
- **Auditable.** A "Show the math" drawer exposes every input and formula used for the verdict.

## How the model works

For a constant-product pool with **sell-side depth `D`** and sale size **`S`**, the average price impact is:

```
impact(S) = S / (D + S)
```

Depth is the USD liquidity on the side you sell into, the quote side when you hold the base token. CoinGecko reports each side separately (`base_token_liquidity_usd`, `quote_token_liquidity_usd`); using whole-pool TVL would understate impact by roughly half, so Preflight uses the correct side.

Fees compound on the post-impact amount:

```
cost(S) = 1 - (1 - impact(S)) × (1 - fee)
```

Time to exit assumes you sell at a configurable participation rate of hourly volume (5% by default):

```
time(S) = S / (participation × hourlyVolume)
```

Across multiple pools, size is allocated proportionally to depth, which equalises marginal impact. The max safe size is the largest `S` where `cost(S) ≤ 2%` and `time(S) ≤ 24h`.

This is deliberately a **model**, not a promise. Concentrated-liquidity ranges, CEX books, and price movement while you sell are not modelled; that is exactly why the app shows live Jupiter quotes beside the model and reports the measured error.

## How the CoinGecko API is used

CoinGecko is the core data source, not a decoration. Every number on the verdict card comes from the Onchain API (network `solana`). The client works with a Pro key on `pro-api.coingecko.com` (`x-cg-pro-api-key`) or a Demo key on `api.coingecko.com` (`x-cg-demo-api-key`); the host is selected by `COINGECKO_API_BASE`.

| Endpoint | What Preflight uses it for |
| --- | --- |
| `GET /onchain/networks/solana/tokens/{mint}` | Token identity, decimals, price, total reserve, 24h volume, top pools |
| `GET /onchain/networks/solana/tokens/{mint}/pools` | Every pool with `reserve_in_usd`, per-side liquidity, `volume_usd.h1/h6/h24`, fee, locked liquidity, creation time |
| `GET /onchain/networks/solana/tokens/{mint}/info` | Holder count and distribution, top-10 concentration, mint/freeze authority, honeypot flag, GT score, developer holding |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` | 7-day volume trend on the deepest pool |
| `GET /onchain/networks/solana/pools/{pool}/liquidity_events` | Liquidity adds vs removals (PumpSwap and Meteora DAMM v2) |
| `GET /onchain/networks/solana/tokens/{mint}/trades` | Trade tape available for validation and future work |
| `GET /onchain/simple/networks/solana/token_price/{mints}` | Batch prices for the portfolio view |
| `GET /onchain/search/pools` | Token search by name, symbol, or mint |

Data is fetched server-side only, so the API key never reaches the browser. Responses are held in a small in-process TTL cache (20 to 300s depending on the endpoint) to stay inside rate limits; the cache is per server instance, so freshness is bounded by the intervals shown in the code.

Where CoinGecko does not report a metric, for example, liquidity events on a DEX it does not cover - the UI says **"Not available for this DEX"** rather than inventing a number. That distinction is part of the product.

## How Solana is used

- **Wallet connection**: the portfolio view connects to an injected Solana wallet (Phantom, Solflare, or Backpack) and reads the public key. No private keys, no signing, no transactions.
- **Onchain balances**: the server reads SPL Token and Token-2022 accounts through a Helius RPC endpoint (`getParsedTokenAccountsByOwner`), so the portfolio is the wallet's real holdings, not a mock list.
- **Jupiter**: live sell quotes (`/swap/v1/quote`, token → USDC) validate the model at four sizes and provide a second price source for reconciliation. The verdict card also links straight to Jupiter with the token pair filled in.
- **Pricing**: CoinGecko prices the onchain balances, so a wallet view can rank the same token across many pools.

The frozen snapshots require no wallet and no key, so judges can see the full product immediately.

## Screens

| Cleared | No-go |
| --- | --- |
| ![Cleared verdict](docs/screenshot-cleared.png) | ![No-go verdict](docs/screenshot-no-go.png) |

| Portfolio exit view | Mobile |
| --- | --- |
| ![Portfolio](docs/screenshot-portfolio.png) | ![Mobile](docs/screenshot-mobile.png) |

The 3-minute demo script, with the exact numbers each fixture produces, is in [`docs/DEMO.md`](docs/DEMO.md).

## Run locally

```bash
git clone https://github.com/topmember-build/preflight.git
cd preflight
npm install
cp .env.example .env.local   # then fill in your keys
npm run dev
```

Open `http://localhost:3000`. With keys configured the app opens on a live token; without keys it falls back to the built-in deep-pool and thin-pool frozen snapshots, which stay available from the chips under the search box.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `COINGECKO_API_KEY` | For live data | CoinGecko API key (Pro or Demo) |
| `COINGECKO_API_BASE` | No | Override the host. Defaults to `https://pro-api.coingecko.com/api/v3`; set `https://api.coingecko.com/api/v3` for a Demo key |
| `HELIUS_RPC_URL` | For portfolio | Helius RPC endpoint for wallet balances (`SOLANA_RPC_URL` is accepted as an alias) |
| `JUPITER_API_KEY` | No | Live route validation and price reconciliation |
| `JUPITER_API_BASE` | No | Override the Jupiter host |

Copy `.env.example` to `.env.local`. `.env.local` is git-ignored; no keys are committed.

### Deploy

See [docs/DEPLOY.md](docs/DEPLOY.md) for the Vercel dashboard and CLI paths, the production environment variables and the post-deploy smoke test.

### Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm start          # production server
npm test           # model + data-normaliser unit tests (20 tests)
npm run typecheck  # TypeScript
npm run lint       # ESLint
```

## Project layout

```
src/
  app/
    api/preflight/   # token → verdict (CoinGecko + Jupiter)
    api/portfolio/   # wallet → positions (Helius + CoinGecko)
    api/search/      # token search
    api/health/      # which keys are configured
  components/        # verdict UI, exit curve, portfolio, wallet hook
  lib/
    model/exit.ts    # impact, cost, time, stress, max safe size
    model/verdict.ts # deterministic verdict rules
    coingecko.ts     # typed CoinGecko client + normalisers
    jupiter.ts       # quote validation + reconciliation
    solana.ts        # Helius RPC balance reader
    risk.ts          # token/pool risk flags
    fixtures.ts      # key-free demo data
```

## Limitations

- Exit cost is a constant-product estimate. Concentrated liquidity and CEX depth are not in the model; the Jupiter check shows the gap on live routes.
- The model assumes you can sell at the chosen participation rate. Real volume is lumpy and can disappear.
- Liquidity-event history is only available for PumpSwap and Meteora DAMM v2. Other DEXes show "not available".
- Holder concentration and authority data come from CoinGecko and may lag the chain.
- Not investment advice.

## Attribution

- Market, pool, holder, and liquidity data: [CoinGecko Onchain API](https://www.coingecko.com/en/api/onchain)
- Solana RPC: [Helius](https://www.helius.dev)
- Route quotes: [Jupiter](https://jup.ag)
- Built with [Next.js](https://nextjs.org), [Tailwind CSS](https://tailwindcss.com), and [@solana/web3.js](https://solana-labs.github.io/solana-web3.js/)
