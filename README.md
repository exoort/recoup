# Recoup

Recoup is a privacy-first PWA for Binance spot traders. Import completed USDT and USDC orders,
compare every open buy with the live market, review completed sells and their realized P&L, and
see exactly how much crypto to sell to recover your original stablecoin spend — or to take only
the profit while leaving that spend invested. For losing positions, it also calculates the buy
now and the future sell that return the original cost at a chosen exit price.

The app also includes a budget-aware dip plan for positions currently below their average entry.

## What it does

### Recovery tracking

- Imports Binance **Spot Order History** and **Spot Trade History** CSV exports, including the
  current trade-history layout where quantities carry asset suffixes (for example
  `0.10000000ETH` and `240.00000000USDT` or `240.00000000USDC`).
- Reads CSV exports generated with English, Russian, or Ukrainian column names as well as localized
  side and order-status values.
- Reads completed orders only and deduplicates repeated imports.
- Applies sells FIFO so only open buy lots are tracked.
- Lists completed sell orders with net proceeds, FIFO-matched cost basis, and realized P&L,
  including sells that fully closed an earlier buy.
- Fetches live Binance spot prices for USDT and USDC markets, with per-symbol recovery if a
  delisted or invalid pair is present in older history.
- Compares every open lot with the current market.
- Highlights an order when it reaches the chosen profit target.
- Shows the exact quantity to sell at the current price to recover that lot's original USDT or
  USDC, or to cash out only the profit.
- Calculates a buy-now and sell-later break-even plan for each losing position at a chosen future
  sell price.
- Keeps the remaining crypto visible as upside.

### Exit modes

A single profit target drives both modes. When a lot reaches it, choose whether to:

- **Recover cost** — sell `C / P` of the asset to return the lot's stablecoin cost; the rest stays
  in the market as upside.
- **Profit only** — sell `(Q × P − C) / P` to withdraw the gain and leave `C / P` of the asset
  invested, so the original cost keeps riding.

`C` is the lot's remaining cost, `Q` its remaining quantity, and `P` the current price. At the
target price both modes sell a different slice of the same lot: recovery sells the principal,
profit-only sells the gain.

### Break-even fixes

Individual buy orders can be marked to **fix at 0%** instead of following the global profit
target. This is designed for the deepest losing lots that a user only wants to get out of at
break-even:

- The fixed lot's target becomes its own entry price, so it is ready as soon as the market
  recovers to that entry.
- At entry, the app sells the whole lot and returns its original cost: 0% loss, 0% profit.
- If the price is already above entry, the app sells only enough to return the cost, so the
  remaining crypto stays as upside.
- Fixed lots always use cost recovery, even when the global exit mode is profit-only, because
  there is no profit to take at break-even.
- Fixes are per order and reversible. Use the **Fix at 0%** button on a lot, or **Fix losing
  orders** to mark every currently losing lot in that position. The rest of the portfolio keeps
  the global target.

### Buy-now / sell-later break-even plan

For a losing position, pick a future sell price between the current market and the current
average. Recoup then calculates two orders for that asset:

- **Buy now** — `q = Q × (A − T) / (T − P)` of the asset at the market price `P`.
- **Sell later** — the whole post-buy quantity `Q + q` at the chosen price `T`.

At `T`, proceeds equal the original cost plus the new buy, so the position is back to break-even
before fees. If `T` is at or above the current average, no buy is needed because selling at `T`
already returns the cost. The plan is shown in each expanded position, and every allocated asset
in the dip plan gets a **Sell to fix P&L** line with the corresponding sell quantity and price.
Click the sell card to open a breakdown of every buy order it closes, including each order's
realized `+%` or `−%` P&L at that sell price and how profitable orders offset losing ones.
`Q` is the current quantity, `A` the average entry, `P` the market price, and `T` the chosen
future sell price, which is also the new average entry. A positive buy is calculated only when
`P < T < A`; at or above `A`, only the sell order is needed.

### Dip planning

- Enter available stablecoins (USDT and USDC are treated 1:1) and an optional safety reserve.
- Allocate only across positions trading below their average entry.
- Choose Balanced, Deepest first, Equal split, or Manual allocation.
- Cap exposure per asset and relative to the existing cost basis.
- Preview the resulting buy quantity, new average entry, and new loss percentage.
- Split the plan across lower price triggers.
- Stress-test the plan against further 10%, 20%, and 30% market declines.
- Plans are projections only. Actual purchases enter the portfolio through the next CSV import.
- The available stablecoin balance is entered manually and does not decrease automatically after
  a trade. Update it after buying.

## Privacy and data

- All order files are parsed in the browser.
- Portfolio data, settings, and plans are stored in `localStorage`.
- No backend, API keys, account connection, or trade execution.
- Only public Binance market-data requests leave the device.

## Supported scope

- USDT- and USDC-quoted spot pairs only.
- Completed orders only. Partially filled or canceled orders are skipped with a warning.
- Binance CSV exports with common column variants in English, Russian, or Ukrainian.
- FIFO cost basis per market. BNB-denominated fees are not converted into stablecoin cost.
- Sell proceeds include the stablecoin quote fee. A base-asset sell fee is treated as an expense
  at the sell price.
- USDT and USDC values are treated approximately 1:1 with each other and with USD. Portfolio
  totals combine both stablecoins on that basis.
- Use one export type per trade period. Mixing Order History and Trade History can double-count
  the same fills because they represent the same activity at different granularities.
- The app does not account for deposits, withdrawals, transfers, staking, or Convert history.

## Development

```bash
npm install
npm run dev
```

Production build and preview:

```bash
npm run build
npm run preview
```

Installability and service-worker offline mode require a secure context — `localhost` during
development, or HTTPS when deployed. The `dist/` directory is a static site and can be served by
any static host.

Tests and type checking:

```bash
npm test
npm run typecheck
```

Regenerate PWA icons after changing `public/icon-source.svg`:

```bash
npm run icons
```

## Deployment

The app is published to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`.
The workflow runs the tests, builds with `BASE_PATH` set to the repository subpath, and deploys
`dist/`.

Live site: <https://exoort.github.io/recoup/>

To reproduce the production build locally:

```bash
BASE_PATH=/recoup/ npm run build
BASE_PATH=/recoup/ npm run preview
```

## Try it

1. Open the app.
2. Use **Try a demo portfolio**, or import `examples/sample-binance-orders.csv`.
3. Set a profit target and choose whether it recovers your cost or takes profit only.
4. Expand a position to see order-level comparisons, the buy-now/sell-later break-even plan, and
   the **Fix at 0%** action on losing buy orders. Click the sell card to see every buy order the
   future sell closes, with each order's `+%` or `−%` P&L.
5. Review **Sell orders** below the holdings for FIFO-matched proceeds and realized P&L.
6. Open **Dip plan**, enter available stablecoins, and review the allocation and downside scenarios.

## Technical notes

- React 19, TypeScript, Vite.
- Papa Parse for CSV handling.
- `vite-plugin-pwa` + Workbox for the app shell and offline launch.
- Live prices use `data-api.binance.vision` with `api.binance.com` as a fallback.
- Last known prices are cached and labeled when stale.
- The interface is available in English and Ukrainian. The language choice is saved locally and
  also localizes numbers, dates, CSV warnings, and planner messages.
- Unit tests cover CSV parsing, FIFO lots and sell matching, fee handling, recovery and
  profit-only exit math, break-even fixes, break-even order math, target-average math, and
  budget allocation.
- Responsive visual checks were done in Chromium at phone, tablet, and desktop widths.
- The production app shell was verified after stopping the server, confirming the service worker
  can launch the installed app offline.

## Disclaimer

Recoup is a planning tool, not financial advice. Figures are estimates before exchange fees and
slippage. Buying more lowers an average entry and loss percentage, but increases exposure and can
increase dollar losses if the market keeps falling.
