<p align="center">
  <img src="docs/banner.png" alt="Preflight: know your exit before you enter" width="100%">
</p>

<p align="center">
  <a href="https://try-preflight.vercel.app"><b>Live app</b></a>
  &nbsp;&middot;&nbsp;
  <a href="#screenshots">Screenshots</a>
  &nbsp;&middot;&nbsp;
  <a href="#how-the-model-works">Model</a>
  &nbsp;&middot;&nbsp;
  <a href="#how-the-coingecko-api-is-used">CoinGecko</a>
  &nbsp;&middot;&nbsp;
  <a href="#how-solana-is-used">Solana</a>
  &nbsp;&middot;&nbsp;
  <a href="#run-locally">Run locally</a>
</p>

<p align="center">
  <a href="https://try-preflight.vercel.app"><img alt="Live app" src="https://img.shields.io/badge/Live-try--preflight.vercel.app-d7fa6b?style=flat-square&labelColor=07090c"></a>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind-4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white">
  <img alt="CoinGecko Onchain" src="https://img.shields.io/badge/CoinGecko-Onchain-8dc63f?style=flat-square&logo=coingecko&logoColor=white">
  <img alt="Solana" src="https://img.shields.io/badge/Solana-mainnet-9945ff?style=flat-square&logo=solana&logoColor=white">
  <img alt="MIT license" src="https://img.shields.io/badge/License-MIT-3da639?style=flat-square">
</p>

<br>

**Preflight** answers the question most trading tools skip: *if I buy this token, who is on the other side when I sell?*

Paste a Solana mint, enter the size you want to trade, and Preflight returns one verdict, `CLEARED`, `CAUTION`, or `NO-GO`, along with the exit cost, time to exit, worst-window cost, and the largest position you can get out of without paying more than 2% and without waiting more than a day.

> **Live app:** <https://try-preflight.vercel.app> &nbsp;&middot;&nbsp; **Source:** <https://github.com/topmember-build/preflight><br>**Demo video:** <https://youtu.be/ghGVFZxYT0E><br>**Built for:** CoinGecko Long Tail: Trading & Financial Markets on Superteam Earn

---

## The problem

Long-tail tokens look liquid until you try to leave. A token can show a $2M market cap and a green chart while the entire sell-side pool is $80k deep. A $20k position is then 25% of the liquidity on the other side, and the exit costs more than the trade was meant to make.

Existing tools show *price*. Preflight shows *exit*: the cost, the time, the depth, and the size that is actually safe.

## What the verdict means

| Verdict | When it is returned |
| --- | --- |
| `CLEARED` | Exit cost is under 2%, time to exit is under 24 hours, and no hard flag is active. |
| `CAUTION` | One limit is close to the line or a soft flag is present, but the exit is still executable. |
| `NO-GO` | A hard flag is active, or the position breaks an exit limit. The card states the reason. |

Every verdict is deterministic. There is no hidden AI score and no black box: the same inputs always produce the same output, and the "Show the math" drawer exposes every formula and input used.

## Screenshots

<p align="center">
  <img src="docs/hero.png" alt="Preflight showing a CLEARED verdict for a deep pool" width="100%">
</p>
<p align="center">
  <sub><b>CLEARED.</b> One position size, one verdict, and the largest safe exit. The card shows cost, time, worst-window cost, and per-pool allocation.</sub>
</p>

<p align="center">
  <img src="docs/showcase-outcomes.png" alt="Preflight no-go verdict and portfolio exit view" width="100%">
</p>
<p align="center">
  <sub><b>Left:</b> thin depth and hard flags force a no-go, with the reason stated. <b>Right:</b> every SPL and Token-2022 position ranked by value locked on exit, not paper value.</sub>
</p>

### Read-only by design

The portfolio view reads public balances through Helius. Connect a wallet to read its address, or paste any address to analyse a wallet you do not control. No signature, no transaction, no private key.

<p align="center">
  <img src="docs/screenshot-mobile.png" alt="Preflight on a phone" width="340">
</p>
<p align="center">
  <sub>The same verdict and exit curve on a phone, where most long-tail trading actually happens.</sub>
</p>

The 2:27 demo is built from screenshots of the running product. The story, timeline, and honesty notes are in [`docs/DEMO.md`](docs/DEMO.md). The film source, voiceover script, audio stems and renders are kept locally and are not part of this repository.

## How the model works

For a constant-product pool with **sell-side depth `D`** and sale size **`S`**, the average price impact is:

```
impact(S) = S / (D + S)
```

Depth is the USD liquidity on the side you sell into, which is the quote side when you hold the base token. CoinGecko reports each side separately (`base_token_liquidity_usd`, `quote_token_liquidity_usd`); using whole-pool TVL would understate impact by roughly half, so Preflight uses the correct side.

Fees compound on the post-impact amount:

```
cost(S) = 1 - (1 - impact(S)) * (1 - fee)
```

Time to exit assumes you sell at a configurable participation rate of hourly volume, 5% by default:

```
time(S) = S / (participation * hourlyVolume)
```

Across multiple pools, size is allocated proportionally to depth, which equalises marginal impact. The max safe size is the largest `S` where `cost(S) <= 2%` and `time(S) <= 24h`, found by bisection over the same model.

This is deliberately a **model**, not a promise. Concentrated-liquidity ranges, CEX books, and price movement while you sell are not modelled. That is exactly why the app shows live Jupiter quotes beside the model and reports the measured gap.

<p align="center">
  <img src="docs/architecture.png" alt="Architecture: React client, Next.js route handlers, CoinGecko, Helius, Jupiter, and the deterministic exit model" width="100%">
</p>

## What you get

- **One verdict.** Deterministic rules, no hidden score. A hard flag or a broken exit limit produces `NO-GO`.
- **Max safe exit.** The largest size that clears the 2% cost limit and the 24-hour time limit, solved by bisection.
- **Where the size goes.** Splits the sale across up to eight pools by sell-side depth and shows per-pool impact, fee, and cost.
- **Worst window.** Stress-tests depth at -50%, volume at -50%, and both together.
- **Live validation.** Fetches executable Jupiter quotes at four sizes and reports the median gap between the model and the route, plus a CoinGecko-to-Jupiter price reconciliation.
- **Portfolio exit view.** Reads every SPL and Token-2022 balance from a wallet and ranks positions by value locked on exit, the difference between paper value and what you would actually receive.
- **Auditable.** The "Show the math" drawer exposes every input and formula behind the verdict.

## How the CoinGecko API is used

CoinGecko is the core data source, not a decoration. Every number on the verdict card comes from the Onchain API (network `solana`). The client works with a Pro key on `pro-api.coingecko.com` (`x-cg-pro-api-key`) or a Demo key on `api.coingecko.com` (`x-cg-demo-api-key`); the host is selected by `COINGECKO_API_BASE`.

| Endpoint | What Preflight uses it for |
| --- | --- |
| `GET /onchain/networks/solana/tokens/{mint}` | Token identity, decimals, price, total reserve, 24h volume, top pools |
| `GET /onchain/networks/solana/tokens/{mint}/pools` | Every pool with `reserve_in_usd`, per-side liquidity, `volume_usd.h1/h6/h24`, fee, locked liquidity, creation time |
| `GET /onchain/networks/solana/tokens/{mint}/info` | Holder count and distribution, top-10 concentration, mint and freeze authority, honeypot flag, GT score, developer holding |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` | 7-day volume trend on the deepest pool |
| `GET /onchain/networks/solana/pools/{pool}/liquidity_events` | Liquidity adds and removals (PumpSwap and Meteora DAMM v2) |
| `GET /onchain/networks/solana/tokens/{mint}/trades` | Trade tape available for validation and future work |
| `GET /onchain/simple/networks/solana/token_price/{mints}` | Batch prices for the portfolio view |
| `GET /onchain/search/pools` | Token search by name, symbol, or mint |

Data is fetched server-side only, so the API key never reaches the browser. Responses are held in a small in-process TTL cache, from 20 to 300 seconds depending on the endpoint, to stay inside rate limits. The cache is per server instance, so freshness is bounded by the intervals shown in the code.

Where CoinGecko does not report a metric, for example liquidity events on a DEX it does not cover, the UI says **"Not available for this DEX"** rather than inventing a number. That distinction is part of the product.

## How Solana is used

- **Wallet connection:** the portfolio view connects to an injected Solana wallet (Phantom, Solflare, or Backpack) and reads the public key. No private keys, no signing, no transactions.
- **Onchain balances:** the server reads SPL Token and Token-2022 accounts through a Helius RPC endpoint (`getParsedTokenAccountsByOwner`), so the portfolio is the wallet's real holdings, not a mock list.
- **Jupiter:** live sell quotes (`/swap/v1/quote`, token to USDC) validate the model at four sizes and provide a second price source for reconciliation. The verdict card also links straight to Jupiter with the token pair filled in.
- **Pricing:** CoinGecko prices the onchain balances, so a wallet view can rank the same token across many pools.

The frozen snapshots require no wallet and no key, so judges can see the full product immediately.

## Run locally

```bash
git clone https://github.com/topmember-build/preflight.git
cd preflight
npm install
cp .env.example .env.local   # then fill in your keys
npm run dev
```

Open `http://localhost:3000`. With keys configured the app opens on a live token. Without keys it falls back to the built-in deep-pool and thin-pool frozen snapshots, which stay available from the chips under the search box.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `COINGECKO_API_KEY` | For live data | CoinGecko API key (Pro or Demo) |
| `COINGECKO_API_BASE` | No | Override the host. Defaults to `https://pro-api.coingecko.com/api/v3`; set `https://api.coingecko.com/api/v3` for a Demo key |
| `HELIUS_RPC_URL` | For portfolio | Helius RPC endpoint for wallet balances (`SOLANA_RPC_URL` is accepted as an alias) |
| `JUPITER_API_KEY` | No | Live route validation and price reconciliation |
| `JUPITER_API_BASE` | No | Override the Jupiter host |
| `NEXT_PUBLIC_APP_URL` | No | Canonical app URL used for metadata and share images |

Copy `.env.example` to `.env.local`. `.env.local` is git-ignored; no keys are committed.

### Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm start          # production server
npm test           # model and data-normaliser tests (22 tests)
npm run typecheck  # TypeScript
npm run lint       # ESLint
```

### Deploy

See [docs/DEPLOY.md](docs/DEPLOY.md) for the Vercel dashboard and CLI paths, the production environment variables, and the post-deploy smoke test.

## Project layout

```
src/
  app/
    api/preflight/   # token to verdict (CoinGecko + Jupiter)
    api/portfolio/   # wallet to positions (Helius + CoinGecko)
    api/search/      # token search
    api/health/      # which keys are configured
  components/        # verdict UI, exit curve, portfolio, wallet hook
  lib/
    model/exit.ts    # impact, cost, time, stress, max safe size
    model/verdict.ts # deterministic verdict rules
    coingecko.ts     # typed CoinGecko client and normalisers
    jupiter.ts       # quote validation and reconciliation
    solana.ts        # Helius RPC balance reader
    risk.ts          # token and pool risk flags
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

## License

MIT. See [LICENSE](LICENSE).
