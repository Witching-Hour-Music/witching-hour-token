# HOUR on Base: liquidity pool plan (draft, nothing executed)

Status 2026-12-30. Every step below that sends a transaction needs the owner's explicit approval of
that exact step (amounts included). Nothing here has been run.

## Where HOUR stands today (read on-chain)

| | |
|---|---|
| Token | `0xFC1c0FFF99845676A588CE21c28C4859F3035866` (Base), 21,369,777 supply, 18 decimals |
| Owner | **2-of-3 Base Safe `0xFa604Ec18bb418FA965D3B4B1a8B892f1EDaB048`** since 2026-12-31 (tx `0x1572fdf5…69b3`). The old owner key `0x5286…4732` (`.env`) still holds 21,364,893 HOUR (99.98%) and stays fee-exempt. |
| Trading | **off**: transfers between non-exempt wallets revert ("Trading not live"). `enableTrading()` is **one-way**. |
| Tax | 7% on non-exempt transfers: 2% burn, 3% to liquidity wallet `0xA327…6C6A`, 2% to reward wallet. Owner can set up to 10% total at any time. |
| Exempt | owner, liquidity wallet, reward wallet, the token itself, bridge vault `0xe535…5C97` |
| Utility live | `/holders` on witchinghourmac.com: 111 HOUR = Neophyte (holders-only stream, replays, early releases) |

## Order of operations

### 0. Counsel gate (before step 4)
Seeding a pool the public can buy from is effectively a token sale. Add to the existing counsel request
(partner-route memo): HOUR as a utility/access token, sold via a DEX pool seeded by Witching Hour Music,
LLC; no revenue share or buyback promises. Steps 1–3 can proceed meanwhile.

### 1. Distribute before selling (now)
Airdrop HOUR to real fans with `scripts/airdrop-hour.mjs` (owner is fee-exempt, so it works with
trading off): Plug n Play buyers, stream regulars, Zora collectors. Start with 111 (Neophyte) each.
Gas: ~0.0000014 ETH per send; the owner has ~0.000014 ETH (≈20 sends), so top up ~$1 of ETH first.

### 2. Make the owner safe: DONE 2026-12-31 (Safe owns HOUR; 20,364,893 HOUR in the Safe, 1,000,000 float)
One hot key controls supply, fees and exemptions. Move it under the 2-of-3 Base Safe that already
owns the bridge vault:
- `transferOwnership(0xFa604Ec18bb418FA965D3B4B1a8B892f1EDaB048)` (owner tx, ~0.0000003 ETH)
- Move the treasury HOUR (all but an operating float) to that Safe, or a vesting/lock contract.
After this, fee/exemption changes need 2 of 3 Safe owners, and the `.env` key holds only a float.

### 3. Fix the token for trading (Safe txs once step 2 is done)
- `setFees(0, 0, 0)`: taxed tokens break Uniswap v3/v4 pools and get flagged as risky by scanners.
  (Keeping a tax is possible on a v2-style pool, but it suppresses trading; not recommended.)
- Publish the treasury plan: how much is locked, for how long, what the float is for.
- `enableTrading()`: **irreversible**, so it goes last, right before the pool opens.

### 4. Seed the pool (after counsel): owner chose SINGLE-SIDED HOUR
Uniswap v3 HOUR/USDC position holding only HOUR, in a range from the start price upward, funded from the
1,000,000 float. No USDC needed; buyers' USDC fills it. Gas only. Needs trading enabled (or the pool exempt) first.

Original two-sided notes:
- Venue: Uniswap v3 on Base (or Aerodrome), pair **HOUR/USDC**.
- Size: $200–$500 USDC plus the matching HOUR. The ratio sets the starting price, e.g. $300 USDC +
  300,000 HOUR → $0.001 per HOUR (FDV ≈ $21k). Pick the price deliberately; it anchors everything.
- Range: full range (v3) to start, so the pool can't drift out of range and stop quoting.
- Lock the LP position (UNCX or Team Finance on Base) for 6–12 months and post the lock link.
- Exempt the pool address only if the tax wasn't set to 0.

### 5. After launch
- Add HOUR to the `/holders` page copy ("get HOUR" → pool link) only after step 4.
- Watch: holders count, pool depth, `/holders` sign-ins. If no one uses the utility, more liquidity
  won't fix that. Iterate on the utility first.

## What not to do
- Don't buy HOUR with the treasury or the CCC trading bot to move the price (market manipulation).
- Don't market revenue share, buybacks or "price goes up" (securities framing).
- Don't call `enableTrading()` before the fee and ownership steps are done.
