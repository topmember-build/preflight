# Deploy

Preflight is a standard Next.js app. It deploys to Vercel with no custom build step.

## 1. Keys

| Variable | Required | Used for |
| --- | --- | --- |
| `COINGECKO_API_KEY` | Yes, for live data | Token, pool, holder, OHLCV and liquidity-event data |
| `HELIUS_RPC_URL` or `SOLANA_RPC_URL` | Yes, for the portfolio tab | Reading SPL and Token-2022 balances |
| `JUPITER_API_KEY` | Optional | Live quote validation and price reconciliation |
| `COINGECKO_API_BASE` | Optional | Override the API host for a Demo key |
| `NEXT_PUBLIC_APP_URL` | Optional | Public URL for metadata and share images |

Set the same names in Vercel. Never put values in the repo.

## 2. Deploy from the dashboard

1. Open <https://vercel.com/new> and import `topmember-build/preflight`.
2. Framework preset: **Next.js**. Build command and output stay default.
3. Add the environment variables above under **Environment Variables**.
4. Deploy.
5. Open the production URL and check `/api/health`. It should return
   `{"coingecko":true,"helius":true,"jupiter":true}`.

## 3. Deploy from the CLI

```bash
npx vercel login
npx vercel link
npx vercel env add COINGECKO_API_KEY production
npx vercel env add HELIUS_RPC_URL production
npx vercel env add JUPITER_API_KEY production
npx vercel --prod
```

If you use a Vercel token instead of an interactive login:

```bash
npx vercel --prod --yes --token "$VERCEL_TOKEN"
```

Add the variables first with `npx vercel env add`, or through the dashboard.

## 4. After the first deploy

- Copy the stable production URL into `README.md` where it says
  `Live app: TODO: Vercel URL`.
- Add `NEXT_PUBLIC_APP_URL` with that URL and redeploy so share images use the
  production host.
- Smoke test:
  - `/` returns a live `CLEARED` verdict for FARTCOIN.
  - `/?mint=8J69rbLTzWWgUJziFY8jeu5tDwEPBwUz4pKBMr5rpump&size=20000` returns `NO-GO`.
  - `/?tab=portfolio&address=AH75Bn6QHSt5K2Ad4p1otns3JTwpSJWZTwiwKWNhmnKx` reads the wallet.
  - `/?demo=thin` works with no keys at all.

## 5. If a key is missing in production

- Without `COINGECKO_API_KEY`, the app runs on frozen snapshots and the header
  says so. The demo chips keep working.
- Without `HELIUS_RPC_URL` or `SOLANA_RPC_URL`, the portfolio tab reports that
  the RPC is not configured instead of failing silently.
- Without `JUPITER_API_KEY`, quote validation shows "unavailable" and the model
  remains the sole estimate.
