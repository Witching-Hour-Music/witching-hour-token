# hOUR token (`witching-hour-token`)

This repository holds the Base `hOUR` ERC-20, the HOUR ↔ hOUR Chain bridge contracts, a draft royalty-settlement contract, Hardhat tests, deployment records, and a small JavaScript integration package. It is part of the hOUR Chain project family from Witching Hour Music: open-source creator-rights, provenance, approvals, and settlement tooling for music and creative work.

`hOUR` is a deployed Base token with a fixed supply. Trading is currently disabled. The contracts in this repo do not implement the full hOUR Chain time-recording, rights-approval, or settlement workflow.

## What works today

- `HourToken` is deployed and source-verified on Base (`chainId` 8453).
- Hardhat tests cover `HourToken`, `HourBridgeVault`, `WrappedHour`, and the draft `RoyaltySettlement` contract.
- `HourBridgeVault` (Base) and `WrappedHour` (hOUR Chain EVM, chain id 9000) implement a 2-of-3 signer lock/mint/burn bridge. Relayer scripts auto-confirm with one signer; a second confirmation is manual.
- App-facing constants and a partial ABI live in `src/integration/hourToken.js`.
- `createSocialFiSupportIntent` builds a reviewable support intent. It does not sign, approve, or send a transfer.
- Read-only inspection of the live Base token is available via `npm run inspect:base`.

Not claimed here: a public token sale, live trading, an independent audit, Filecoin storage, Solana consent, or a production hOUR Chain mainnet.

## Token

| | |
|---|---|
| Name | Witching Hour |
| Symbol | `hOUR` |
| Network | Base |
| Chain ID | `8453` |
| Contract | `0xFC1c0FFF99845676A588CE21c28C4859F3035866` |
| BaseScan | https://basescan.org/address/0xFC1c0FFF99845676A588CE21c28C4859F3035866#code |
| Supply | `21,369,777` (18 decimals) |

Recorded deployment addresses and transaction hashes are in [`deployments/base-mainnet.json`](deployments/base-mainnet.json) and [`deployments/hourchain-9000-2.json`](deployments/hourchain-9000-2.json).

## Current status

Live Base reads and the deployment records agree on the following:

- Source verified on BaseScan.
- `tradingEnabled` is `false`. Transfers between non-exempt wallets revert until the owner calls `enableTrading()`.
- Token owner is the 2-of-3 Base Safe `0xFa604Ec18bb418FA965D3B4B1a8B892f1EDaB048`.
- Fees remain owner-controlled: burn `2`, liquidity `3`, reward `2`.
- Witching-hour window is `0`–`0`.
- Liquidity has not been added. Trading has not been enabled.

`src/integration/hourToken.js` still lists the original deployer as `owner`. Treat on-chain `owner()` and [`deployments/base-mainnet.json`](deployments/base-mainnet.json) as the current custody record. See [`INTEGRATION.md`](INTEGRATION.md).

`RoyaltySettlement` is a draft, unaudited implementation. Do not deploy it against live funds without a security review.

## Related repositories

- Protocol: [hOUR-Chain](https://github.com/witchinghourartcollective/hOUR-Chain)
- Filecoin evidence: [hour-chain-filecoin](https://github.com/witchinghourartcollective/hour-chain-filecoin)
- Solana consent kit: [hour-chain-solana](https://github.com/witchinghourartcollective/hour-chain-solana)
- This token and bridge repo: [witching-hour-token](https://github.com/Witching-Hour-Music/witching-hour-token)

## Install, build, and test

Requires Node.js 22 or later. The lockfile is committed; CI uses Node.js 24.

```bash
npm ci
npm run compile
npm test
```

`npm test` runs the Hardhat contract tests and the SocialFi intent test.

Inspect the live Base deployment (read-only; uses public Base RPC unless `BASE_RPC_URL` is set):

```bash
npm run inspect:base
```

Copy [`.env.example`](.env.example) to `.env` only when you need deployment, verification, or relayer keys. Never commit `.env` or private keys.

## Repository layout

- `contracts/` — Solidity sources
- `test/` — Hardhat and Node tests
- `scripts/` — deploy, inspect, airdrop, Safe, and bridge relayer tooling
- `src/integration/` — app-facing token constants, ABI, and SocialFi intent helper
- `deployments/` — recorded addresses and transaction hashes
- `docs/` — SocialFi boundary and a draft liquidity-pool plan

Operational launch notes are in [`LAUNCH_RUNBOOK.md`](LAUNCH_RUNBOOK.md). The liquidity-pool plan in [`docs/hour-lp-plan.md`](docs/hour-lp-plan.md) is a draft; it is not a record of executed trades.

## License

No `LICENSE` file is present. `package.json` currently says `ISC`, and the Solidity sources use `SPDX-License-Identifier: MIT`. Those two declarations do not match, so this repository should not be treated as having a settled open-source license until the owner records one.

## Security

See [`SECURITY.md`](SECURITY.md). Report vulnerabilities privately. Do not open a public issue for key material, signer custody, or unpatched fund-moving bugs.
