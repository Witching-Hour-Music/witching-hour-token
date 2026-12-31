# Security Policy

## Scope

This repository contains the Base `hOUR` token, bridge contracts, a draft royalty-settlement contract, and related scripts. Several components can move funds or change token permissions. Treat owner keys, Safe owners, and bridge signers as production secrets.

`RoyaltySettlement` is marked draft and unaudited. The HOUR bridge is a trusted 2-of-3 signer bridge, not a light-client bridge.

## Supported versions

The `main` branch is the only maintained line. There are no tagged releases.

## Reporting a vulnerability

Report security issues privately to Witching Hour Music at `fletchervaughn@witchinghourmac.com`.

Include:

- the affected file, contract, or script
- the network and address, if a live deployment is involved
- steps to reproduce
- the impact you observed

Please do not open a public GitHub issue for undisclosed vulnerabilities, private keys, seed phrases, or signer custody problems.

You should receive an acknowledgement after the report is read. Timing depends on severity and whether a live deployment is affected.

## Handling secrets

- Copy `.env.example` to `.env` locally. Do not commit `.env`, key files, or exported signer material.
- `scripts/relayer/export-signer-key.mjs` writes a private key to a path you choose. Run it yourself, store the file outside this repository, then delete the local copy.
- Deployment and relayer scripts can spend gas or move tokens. Review the target network and addresses before running them.
