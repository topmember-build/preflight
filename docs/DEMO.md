# 3-minute demo script

Record at 1440×900 (or 1920×1080), browser zoom 100%, no bookmarks bar. Two takes max: the demo data is deterministic, so every number below will match.

Pre-open these tabs:

1. `https://try-preflight.vercel.app/?demo=thin&size=20000`: thin pool, no-go
2. `https://try-preflight.vercel.app/?demo=deep&size=20000`: deep pool, cleared
3. `https://try-preflight.vercel.app/?tab=portfolio&demo=deep`: portfolio view

Keep the app in the front tab. Move the cursor slowly and deliberately; do not scroll past the verdict card while talking.

---

## 0:00 to 0:20 · The problem

**On screen:** the thin-pool NO-GO verdict, mouse resting near the verdict.

**Say:**

> Long-tail tokens look liquid right up until you try to leave. This token shows a $378k pool and a live chart. But if I want to sell $20,000, the actual exit costs 9.8% and takes two days.
>
> This is Preflight. You paste a Solana mint, enter a position size, and it tells you one thing: can you get out?

## 0:20 to 0:50 · One verdict, and the max safe size

**On screen:** point at `NO-GO`, then the `MAX SAFE EXIT $3,350` bar.

**Say:**

> No-go, because the exit breaks both limits. Exit cost is above 5%, and time to exit is two days. My size is six times the maximum safe exit, $3,350.
>
> Those limits are fixed and public: 2% exit cost, 24 hours. There is no hidden risk score. You can read the rules on the card.

**On screen:** hover the three reasons under the bar, then the red `WORST WINDOW 17.7%` tile.

**Say:**

> And it is not just today. If depth halves, the same position costs 17.7%. That is the stress test, not a forecast.

## 0:50 to 1:20 · The same size on a deep pool

**On screen:** click the `FARTCOIN deep · 4 Dec` snapshot chip. Let the verdict render.

**Say:**

> Same $20,000, a token with real depth. Cleared. The exit costs 1.2%, takes about seven hours, and the maximum safe exit is $36,900, nearly twice my position.

**On screen:** move to the exit-cost curve. Point at the vertical line at `YOUR SIZE`, then the dashed line at `MAX SAFE`.

**Say:**

> This curve is the whole model in one picture. Cost rises with size. The dashed line is the 2% limit. The vertical line is where my size sits. The green dot is the largest size that still clears it.

## 1:20 to 1:50 · Where the size actually goes

**On screen:** scroll to `WHERE THE SIZE GOES` and `RISK FLAGS`.

**Say:**

> Preflight does not pretend there is one pool. It splits the sale across every pool by sell-side depth, here four pools, led by a $2M Raydium book - so each pool absorbs the same marginal impact.
>
> Next to it, the token facts that change the exit: holder concentration, mint and freeze authority, honeypot status, locked liquidity, pool age. Any red flag blocks the verdict outright.

## 1:50 to 2:15 · Auditable, and checked against a real route

**On screen:** open `Show the math`, scroll the inputs. Then close it and scroll to `MODEL VS LIVE JUPITER ROUTE` and `PRICE RECONCILIATION`.

**Say:**

> Every input is exposed: depth, fee, volume, participation - so you can argue with the model instead of trusting it.
>
> And because a model is not a promise, Preflight also pulls live Jupiter sell quotes at four sizes and reports the gap between the model and the executable route, plus a CoinGecko-versus-Jupiter price check.

## 2:15 to 2:40 · The portfolio view

**On screen:** switch to `Portfolio` and click `Sample wallet`. Then point at `DEAD`, `WOJAK`, and the `VALUE YOU KEEP 83.5%` tile.

**Say:**

> The same engine runs on a whole wallet. It reads every SPL and Token-2022 balance through Helius, prices each token with CoinGecko, and ranks positions by value locked on exit.
>
> This wallet shows $42,900 on paper and $35,831 if it sold today. One dead token accounts for most of the gap. Click any row and it opens the full preflight for that mint.

## 2:40 to 3:00 · Close

**On screen:** back to the deep-pool verdict, then the footer.

**Say:**

> Preflight is built on the CoinGecko Onchain API for depth, pools and token facts, Jupiter for route validation, and Helius for wallet balances. It is live, the repo is public, and every number is reproducible.
>
> Know your exit before you enter.

---

## Capture notes

- Record the browser window only, 30 fps, H.264. Keep the file under 100 MB.
- Add a title card for 2 seconds if the platform allows: `Preflight: know your exit before you enter`.
- Do not add background music louder than the voice. If there is no voiceover, add captions with the lines above.
- Verify before recording: `/api/health` shows `coingecko: true` when keys are configured, or leave the frozen snapshots on and say "frozen snapshot" once, on camera, so the numbers are not misrepresented.
- The thin fixture numbers on screen are: exit cost **9.8%**, worst window **17.7%**, time **2.0 days**, max safe **$3,350**, depth **$189k**.
- The deep fixture numbers are: exit cost **1.2%**, worst window **2.1%**, time **7.1 hours**, max safe **$36,900**, depth **$2.07M**.
